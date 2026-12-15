/**
 * Which texts of a document to translate, and the data that writes their translations into another language.
 * Pure: takes the collection's or global's fields and the document as read in each language (depth 0, no fallback).
 *
 * Translated: text, textarea and rich text fields marked `localized`, also inside groups, tabs, rows, arrays and
 * blocks that are not localized themselves (a project's photos, hotspots, achievements): those rows are the same
 * in every language, so they are matched by id and only their own texts change.
 * Left alone: uploads, relationships and anything else that is not text (a language without its own file keeps
 * showing the Russian one), texts with no letters («10%»), and a localized array, group, tab or blocks field, whose
 * rows differ per language: none exist yet, and copying its rows would also copy their photos into the language.
 */
import type { Field } from 'payload'

export type TranslateMode = 'empty' | 'all'

/** One text to translate. Rich text gives one per paragraph, heading or list item */
export type Piece = {
  key: string
  /** Where it is, by the admin's English labels: the model's context */
  where: string
  text: string
}

type Obj = Record<string, unknown>
type LexicalNode = { type?: string; text?: string; children?: LexicalNode[]; [k: string]: unknown }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v))
const hasLetters = (s: string) => /\p{L}/u.test(s)

/** Languages written without spaces between words: no spaces are kept around formatted words there */
const UNSPACED = new Set(['zh', 'ja', 'th', 'lo', 'km', 'my'])

/** The English label of a field, tab or row, for the model; tr() labels carry one */
function labelOf(item: { label?: unknown; name?: string }): string {
  const { label, name } = item
  if (typeof label === 'string') return label
  if (isObj(label)) {
    const text = label.en ?? label.ru ?? Object.values(label)[0]
    if (typeof text === 'string') return text
  }
  return name ? name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()) : ''
}

/** The text leaves of each block of a Lexical document: paragraph, heading, quote, list item, table cell */
function lexicalBlocks(node: LexicalNode, out: LexicalNode[][] = []): LexicalNode[][] {
  const children = Array.isArray(node.children) ? node.children : []
  const inline = children.some((c) => c?.type === 'text' || c?.type === 'link' || c?.type === 'autolink' || c?.type === 'linebreak')
  if (inline) {
    const leaves: LexicalNode[] = []
    const collect = (n: LexicalNode) => {
      if (n?.type === 'text' && typeof n.text === 'string') leaves.push(n)
      else if (n?.type === 'linebreak') leaves.push(n)
      else if (Array.isArray(n?.children)) n.children.forEach(collect)
    }
    children.forEach(collect)
    out.push(leaves)
  } else children.forEach((c) => isObj(c) && lexicalBlocks(c, out))
  return out
}

const lexicalRoot = (value: unknown): LexicalNode | null => (isObj(value) && isObj(value.root) ? (value.root as LexicalNode) : null)

/** Rich text with at least one word in it */
export function richTextHasText(value: unknown): boolean {
  const root = lexicalRoot(value)
  return !!root && lexicalBlocks(root).some((leaves) => leaves.some((l) => typeof l.text === 'string' && hasLetters(l.text)))
}

/** The text of one block for the model: one leaf as it is, several as <x1>…</x1><x2>…</x2>, line breaks as new lines */
export function encodeBlock(leaves: LexicalNode[]): { text: string; tagged: LexicalNode[] } {
  const words = leaves.filter((l) => l.type === 'text' && !!l.text?.trim())
  if (words.length === 1) return { text: words[0].text!, tagged: words }
  let text = ''
  let n = 0
  for (const l of leaves) {
    if (l.type === 'linebreak') text += '\n'
    else if (!l.text?.trim()) text += l.text ?? ''
    else text += `<x${++n}>${l.text}</x${n}>`
  }
  return { text, tagged: words }
}

/** Keeps the spaces a formatted word had around it, where the target language puts spaces between words */
function keepEdges(original: string, translated: string, spaced: boolean) {
  const core = translated.trim()
  if (!spaced) return core
  return `${original.match(/^\s*/)![0]}${core}${original.match(/\s*$/)![0]}`
}

/**
 * Puts a block's translation back into its leaves. With all of its tags back, each leaf gets its own words, so bold
 * words and links stay on the right words. Otherwise the whole text goes into the first leaf and the formatting of
 * the others is lost, rather than the text.
 */
export function decodeBlock(tagged: LexicalNode[], translated: string, spaced: boolean) {
  if (tagged.length === 1) {
    tagged[0].text = keepEdges(tagged[0].text!, translated.replace(/<\/?x\d+>/g, ''), spaced)
    return
  }
  const found = new Map<number, string>()
  for (const m of translated.matchAll(/<x(\d+)>([\s\S]*?)<\/x\1>/g)) found.set(Number(m[1]), m[2])
  if (tagged.every((_, i) => found.has(i + 1))) {
    tagged.forEach((leaf, i) => (leaf.text = keepEdges(leaf.text!, found.get(i + 1)!, spaced)))
    return
  }
  tagged.forEach((leaf, i) => (leaf.text = i === 0 ? translated.replace(/<\/?x\d+>/g, '').trim() : ''))
}

type Ctx = { where: string[]; top: string | null }

/**
 * The texts to translate from `source` (the document in the language translated from) and a function that turns
 * their translations into the data to save in the other language, given `target` (the document as it is in that
 * language). `mode: 'empty'` skips fields that language already has.
 */
export function planTranslation(args: { fields: Field[]; source: Obj; target: Obj; mode: TranslateMode; to: string }) {
  const { fields, source, mode, to } = args
  const draft = clone(args.target) ?? {}
  const spaced = !UNSPACED.has(to.split('-')[0])
  const pieces: Piece[] = []
  /** Each field's writer: it applies the field's translations if they are all there, and says whether it did */
  const writers: { top: string; write: (t: Map<string, string>) => boolean }[] = []
  let counter = 0
  const nextKey = () => String(++counter)
  const whereOf = (ctx: Ctx, label: string) => [...ctx.where, label].filter(Boolean).join(' › ')

  const walk = (list: Field[], src: Obj | undefined, dst: Obj, ctx: Ctx) => {
    for (const field of list) {
      const f = field as Field & { name?: string; localized?: boolean; fields?: Field[] }
      switch (field.type) {
        case 'tabs':
          for (const tab of field.tabs) {
            const label = labelOf(tab as { label?: unknown })
            if ('name' in tab && tab.name) {
              if ('localized' in tab && tab.localized) continue
              const name = tab.name
              if (!isObj(dst[name])) dst[name] = {}
              walk(tab.fields, isObj(src?.[name]) ? (src![name] as Obj) : undefined, dst[name] as Obj, {
                ...ctx,
                where: [...ctx.where, label],
                top: ctx.top ?? name,
              })
            } else walk(tab.fields, src, dst, { ...ctx, where: [...ctx.where, label] })
          }
          break
        case 'row':
          walk(field.fields, src, dst, ctx)
          break
        case 'collapsible':
          walk(field.fields, src, dst, { ...ctx, where: [...ctx.where, labelOf(field as { label?: unknown })] })
          break
        case 'group': {
          if (!('name' in field) || !field.name) {
            walk(field.fields, src, dst, { ...ctx, where: [...ctx.where, labelOf(field as { label?: unknown })] })
            break
          }
          if (f.localized) break
          const name = field.name
          if (!isObj(dst[name])) dst[name] = {}
          walk(field.fields, isObj(src?.[name]) ? (src![name] as Obj) : undefined, dst[name] as Obj, {
            ...ctx,
            where: [...ctx.where, labelOf(f)],
            top: ctx.top ?? name,
          })
          break
        }
        case 'array':
        case 'blocks': {
          if (f.localized) break
          const name = field.name
          const srcRows = Array.isArray(src?.[name]) ? (src![name] as Obj[]) : []
          const dstRows = Array.isArray(dst[name]) ? (dst[name] as Obj[]) : []
          const rowLabel = labelOf({ label: (field as { labels?: { singular?: unknown } }).labels?.singular, name }) || labelOf(f)
          dstRows.forEach((row, i) => {
            if (!isObj(row)) return
            // Rows are the same in every language: the same id, or failing that the same place
            const srcRow = srcRows.find((r) => isObj(r) && r.id != null && r.id === row.id) ?? (row.id == null ? srcRows[i] : undefined)
            const rowFields =
              field.type === 'array' ? field.fields : (field.blocks.find((b) => b.slug === row.blockType)?.fields ?? [])
            walk(rowFields, isObj(srcRow) ? srcRow : undefined, row, {
              ...ctx,
              where: [...ctx.where, `${rowLabel} ${i + 1}`],
              top: ctx.top ?? name,
            })
          })
          break
        }
        case 'text':
        case 'textarea': {
          if (!f.localized) break
          const name = field.name
          const value = src?.[name]
          if (typeof value !== 'string' || !hasLetters(value)) break
          const existing = dst[name]
          if (mode === 'empty' && typeof existing === 'string' && existing.trim()) break
          const key = nextKey()
          pieces.push({ key, where: whereOf(ctx, labelOf(f)), text: value })
          writers.push({
            top: ctx.top ?? name,
            write: (t) => {
              const translated = t.get(key)
              if (translated === undefined) return false
              dst[name] = translated.replace(/<\/?x\d+>/g, '').trim()
              return true
            },
          })
          break
        }
        case 'richText': {
          if (!f.localized) break
          const name = field.name
          const value = src?.[name]
          if (!richTextHasText(value)) break
          if (mode === 'empty' && richTextHasText(dst[name])) break
          const copy = clone(value) as Obj
          const where = whereOf(ctx, labelOf(f))
          const blocks = lexicalBlocks(lexicalRoot(copy)!)
            .map((leaves) => encodeBlock(leaves))
            .filter((b) => b.tagged.length && hasLetters(b.text))
            .map((b) => ({ ...b, key: nextKey() }))
          blocks.forEach((b, i) => pieces.push({ key: b.key, where: blocks.length > 1 ? `${where} (paragraph ${i + 1})` : where, text: b.text }))
          writers.push({
            top: ctx.top ?? name,
            write: (t) => {
              // All or nothing: half a text in one language and half in the other helps nobody
              if (!blocks.every((b) => t.has(b.key))) return false
              for (const b of blocks) decodeBlock(b.tagged, t.get(b.key)!, spaced)
              dst[name] = copy
              return true
            },
          })
          break
        }
        default:
          break
      }
    }
  }

  walk(fields, source, draft, { where: [], top: null })

  return {
    pieces,
    /** The data to save in the target language (only the top-level fields that changed) and how many fields it fills */
    finish(translations: Map<string, string>) {
      const changed = new Set<string>()
      let written = 0
      let missed = 0
      for (const w of writers) {
        if (w.write(translations)) {
          written++
          changed.add(w.top)
        } else missed++
      }
      const data: Obj = {}
      for (const top of changed) data[top] = draft[top]
      return { data, written, missed }
    },
  }
}

/** Whether the fields have anything the translator can fill: such a collection or global gets the «Перевести» button */
export function hasTranslatableFields(fields: Field[]): boolean {
  return fields.some((field) => {
    const f = field as Field & { localized?: boolean }
    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'richText':
        return !!f.localized
      case 'tabs':
        return field.tabs.some((tab) => !('localized' in tab && tab.localized) && hasTranslatableFields(tab.fields))
      case 'row':
      case 'collapsible':
        return hasTranslatableFields(field.fields)
      case 'group':
      case 'array':
        return !f.localized && hasTranslatableFields(field.fields)
      case 'blocks':
        return !f.localized && field.blocks.some((b) => hasTranslatableFields(b.fields))
      default:
        return false
    }
  })
}
