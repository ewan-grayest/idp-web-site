/**
 * Translation tasks started from the admin's «Перевести» drawer: one document, from the content language being
 * edited into the languages picked. They run in the background, one at a time (GigaChat's free tier answers one
 * request at a time), and the drawer follows their steps at GET /api/v1/translate/job/:id. Server only.
 *
 * The saved text is translated: the drawer asks to save first. Each language is read as it is, without falling
 * back to Russian, and saved with only the fields that got a translation, as the signed-in editor.
 */
import { randomUUID } from 'node:crypto'
import type { CollectionSlug, Field, GlobalSlug, Payload, TypedLocale, TypedUser } from 'payload'

import { planTranslation, type Piece, type TranslateMode } from './translateFields'
import { buildMessages, chunkPieces, parseReply } from './translatePrompt'
import { chat, TranslateServiceError } from './translateService'
import type { TranslateSettings } from './translateSettings'

export type TranslateTarget = { collection: string; id: string | number } | { global: string }

type JobError = { key: string; vars?: Record<string, string | number> }

export type JobLanguage = {
  code: string
  status: 'waiting' | 'running' | 'done' | 'nothing' | 'failed'
  /** The batch being translated, of how many */
  part?: number
  parts?: number
  /** Fields filled, and fields left as they were because the model's answer missed them */
  written?: number
  missed?: number
  error?: JobError
}

export type TranslateJob = {
  id: string
  status: 'queued' | 'running' | 'done'
  target: TranslateTarget
  from: string
  mode: TranslateMode
  languages: JobLanguage[]
  startedAt: string
  finishedAt?: string
}

/** Kept on globalThis, so the development server's reloads keep the queue and the tasks the drawer follows */
const state = ((globalThis as { __idpTranslate?: { jobs: Map<string, TranslateJob>; tail: Promise<unknown> } }).__idpTranslate ??= {
  jobs: new Map(),
  tail: Promise.resolve(),
})

const KEEP_MS = 60 * 60_000

export const getJob = (id: string) => state.jobs.get(id)

/** The fields and name of a collection or global, as the model sees them */
export function describeTarget(payload: Payload, target: TranslateTarget): { fields: Field[]; label: string; titleField?: string } | null {
  const english = (label: unknown, fallback: string) =>
    typeof label === 'string' ? label : label && typeof label === 'object' && typeof (label as { en?: unknown }).en === 'string' ? (label as { en: string }).en : fallback
  if ('global' in target) {
    const config = payload.config.globals.find((g) => g.slug === target.global)
    return config ? { fields: config.fields, label: english(config.label, config.slug) } : null
  }
  const config = payload.collections[target.collection as CollectionSlug]?.config
  if (!config) return null
  return { fields: config.fields, label: english(config.labels?.singular, config.slug), titleField: config.admin?.useAsTitle }
}

/** Starts a task, after any already running; returns it at once */
export function startTranslation(args: {
  payload: Payload
  user: TypedUser
  settings: TranslateSettings
  target: TranslateTarget
  from: string
  to: string[]
  mode: TranslateMode
  hint?: string
}): TranslateJob {
  const now = Date.now()
  for (const [id, job] of state.jobs) if (job.finishedAt && now - Date.parse(job.finishedAt) > KEEP_MS) state.jobs.delete(id)
  const job: TranslateJob = {
    id: randomUUID(),
    status: 'queued',
    target: args.target,
    from: args.from,
    mode: args.mode,
    languages: args.to.map((code) => ({ code, status: 'waiting' })),
    startedAt: new Date(now).toISOString(),
  }
  state.jobs.set(job.id, job)
  state.tail = state.tail.then(() => runJob(job, args)).catch(() => undefined)
  return job
}

/** Asks for the missing ones again once, and for the whole batch again if the first answer was no JSON at all */
async function translateBatch(settings: TranslateSettings, pieces: Piece[], ask: (pieces: Piece[]) => ReturnType<typeof buildMessages>) {
  const found = new Map<string, string>()
  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    const missing = pieces.filter((p) => !found.has(p.key))
    if (!missing.length) break
    try {
      const reply = await chat(settings, ask(missing))
      for (const [key, text] of parseReply(reply, missing.map((p) => p.key))) found.set(key, text)
    } catch (e) {
      if (e instanceof TranslateServiceError) throw e
      lastError = e
    }
  }
  if (!found.size && lastError) throw new TranslateServiceError('reply', lastError instanceof Error ? lastError.message : String(lastError))
  return found
}

const asError = (e: unknown): JobError => {
  if (e instanceof TranslateServiceError) return { key: e.key, vars: e.vars }
  const message = e instanceof Error ? e.message : String(e)
  // Payload's ValidationError lists the fields that failed
  const fields = (e as { data?: { errors?: { path?: string }[] } })?.data?.errors?.map((x) => x.path).filter(Boolean)
  return { key: 'save', vars: { detail: fields?.length ? `${message}: ${fields.join(', ')}` : message } }
}

async function runJob(
  job: TranslateJob,
  { payload, user, settings, target, hint }: { payload: Payload; user: TypedUser; settings: TranslateSettings; target: TranslateTarget; hint?: string },
) {
  job.status = 'running'
  const log = (text: string) => payload.logger.info(`Translation ${job.id.slice(0, 8)}: ${text}`)
  const where = 'global' in target ? `global ${target.global}` : `${target.collection} ${target.id}`
  log(`${where}, ${job.from} → ${job.languages.map((l) => l.code).join(', ')} (${job.mode === 'all' ? 'all fields' : 'empty fields'}), ${settings.provider} ${settings.model}`)

  const access = { user, overrideAccess: false, depth: 0 } as const
  // Each language as it is: an untranslated field reads empty rather than in Russian
  const read = async (locale: string) =>
    ('global' in target
      ? await payload.findGlobal({ slug: target.global as GlobalSlug, locale: locale as TypedLocale, fallbackLocale: false, ...access })
      : await payload.findByID({ collection: target.collection as CollectionSlug, id: target.id, locale: locale as TypedLocale, fallbackLocale: false, ...access })) as unknown as Record<string, unknown>
  const write = (locale: string, data: Record<string, unknown>) =>
    'global' in target
      ? payload.updateGlobal({ slug: target.global as GlobalSlug, locale: locale as TypedLocale, data: data as never, ...access })
      : payload.update({ collection: target.collection as CollectionSlug, id: target.id, locale: locale as TypedLocale, data: data as never, ...access })

  let stopAll: JobError | undefined
  try {
    const described = describeTarget(payload, target)
    if (!described) throw new Error(`Unknown ${where}`)
    const source = await read(job.from)
    const title = described.titleField && typeof source[described.titleField] === 'string' ? (source[described.titleField] as string) : ''
    const document = title ? `${described.label} «${title}»` : described.label

    for (const lang of job.languages) {
      if (stopAll) {
        Object.assign(lang, { status: 'failed', error: stopAll })
        continue
      }
      lang.status = 'running'
      try {
        const current = await read(lang.code)
        const plan = planTranslation({ fields: described.fields, source, target: current, mode: job.mode, to: lang.code })
        if (!plan.pieces.length) {
          lang.status = 'nothing'
          continue
        }
        const batches = chunkPieces(plan.pieces)
        lang.parts = batches.length
        const translations = new Map<string, string>()
        for (const [i, batch] of batches.entries()) {
          lang.part = i + 1
          const found = await translateBatch(settings, batch, (pieces) => buildMessages({ from: job.from, to: lang.code, pieces, document, hint }))
          for (const [key, text] of found) translations.set(key, text)
        }
        const { data, written, missed } = plan.finish(translations)
        if (Object.keys(data).length) await write(lang.code, data)
        Object.assign(lang, { written, missed, status: written ? 'done' : 'failed', ...(written ? {} : { error: { key: 'reply' } }) })
        log(`${lang.code}: ${written} fields filled${missed ? `, ${missed} left as they were` : ''}`)
      } catch (e) {
        Object.assign(lang, { status: 'failed', error: asError(e) })
        if (e instanceof TranslateServiceError && e.stopsAll) stopAll = lang.error
        payload.logger.warn(`Translation ${job.id.slice(0, 8)}: ${lang.code} failed: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  } catch (e) {
    const error = asError(e)
    for (const lang of job.languages) if (lang.status === 'waiting' || lang.status === 'running') Object.assign(lang, { status: 'failed', error })
    payload.logger.warn(`Translation ${job.id.slice(0, 8)} failed: ${e instanceof Error ? e.message : String(e)}`)
  } finally {
    job.status = 'done'
    job.finishedAt = new Date().toISOString()
  }
}
