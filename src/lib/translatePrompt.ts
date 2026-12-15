/**
 * What the translator sends to the model and how it reads the answer. Pure.
 * Texts go in batches as one JSON object, each with where it is on the site, so the model sees the page's context;
 * the answer is a JSON object with the same keys.
 */
import type { Piece } from './translateFields'

/** A language's English name for the model, from its code, so a language added later needs nothing here */
export function languageName(code: string): string {
  // Chinese on the site is Simplified (zh-CN)
  const tag = code === 'zh' ? 'zh-Hans' : code
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(tag) ?? code
  } catch {
    return code
  }
}

/** Batches of texts small enough for one answer; a text longer than that goes alone */
export function chunkPieces(pieces: Piece[], maxChars = 3000): Piece[][] {
  const chunks: Piece[][] = []
  let current: Piece[] = []
  let size = 0
  for (const p of pieces) {
    if (current.length && size + p.text.length > maxChars) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(p)
    size += p.text.length
  }
  if (current.length) chunks.push(current)
  return chunks
}

export type ChatMessage = { role: 'system' | 'user'; content: string }

export function buildMessages(args: { from: string; to: string; pieces: Piece[]; document?: string; hint?: string }): ChatMessage[] {
  const from = languageName(args.from)
  const to = languageName(args.to)
  const system = [
    'You are a professional translator and copywriter for the website of ID project, an interior design studio: residential and public interiors, product design (ID Lab) and Get-Together, a bonus scheme for partner shops.',
    `Translate the website's texts from ${from} into ${to}.`,
    `- Write natural, polished ${to}, as a native copywriter at an architecture and design studio would. Keep the meaning, tone and detail; add nothing and leave nothing out.`,
    '- Each text says where on the site it is. Use that to choose the words: a tag or label stays short, a job title is a job title, an article reads as an article.',
    `- Keep the names ID project, ID Lab and Get-Together as they are. Write people's names, streets and other proper names the way they are usually written in ${to}.`,
    '- Leave web addresses, e-mail addresses, phone numbers, @names, #hashtags and numbers as they are.',
    '- Keep tags such as <x1>…</x1> exactly as they are, each around the words that match the words it surrounds in the original. Keep line breaks.',
    '- Answer with one JSON object only, without comments or code fences: the same keys as the texts you were given, each with its translation as a string.',
  ].join('\n')
  const texts = Object.fromEntries(args.pieces.map((p) => [p.key, { where: p.where, text: p.text }]))
  const user = [
    `Target language: ${to} (${args.to})`,
    args.document ? `Page: ${args.document}` : '',
    args.hint?.trim() ? `Editor's note for this translation: ${args.hint.trim()}` : '',
    `Texts to translate, as JSON ("where" is where the text is on the site, "text" is what to translate):`,
    JSON.stringify(texts, null, 1),
  ]
    .filter(Boolean)
    .join('\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
}

/** JSON.parse that also takes line breaks and tabs written as they are inside strings, which models sometimes do */
function lenientParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    let out = ''
    let inString = false
    let escaped = false
    for (const ch of text) {
      if (inString && !escaped && (ch === '\n' || ch === '\r' || ch === '\t')) {
        out += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : '\\t'
        continue
      }
      if (ch === '"' && !escaped) inString = !inString
      escaped = ch === '\\' && !escaped
      out += ch
    }
    return JSON.parse(out)
  }
}

/** The translations in a model's answer, by key: only the keys asked for, only strings. Throws if there is no JSON */
export function parseReply(reply: string, keys: string[]): Map<string, string> {
  const text = reply.replace(/```(?:json)?/gi, '')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('No JSON object in the reply')
  const parsed = lenientParse(text.slice(start, end + 1))
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('The reply is not a JSON object')
  const found = new Map<string, string>()
  for (const key of keys) {
    const value = (parsed as Record<string, unknown>)[key]
    // Some models answer in the shape they were asked in
    const text = typeof value === 'string' ? value : typeof value === 'object' && value && typeof (value as { text?: unknown }).text === 'string' ? (value as { text: string }).text : undefined
    if (text !== undefined && text.trim()) found.set(key, text)
  }
  return found
}
