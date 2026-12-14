/**
 * /api/v1/translate: the admin's «Перевести» drawer (src/components/admin/translate/). Signed-in staff only.
 *   GET  /translate          whether translation is set up on the server, and with which service and model
 *   POST /translate          { collection, id } or { global }, from, to[], mode ('empty' | 'all'), hint?: starts a task
 *   GET  /translate/job/:id  the task's progress, language by language
 */
import type { Endpoint, PayloadRequest } from 'payload'

import { hasTranslatableFields } from '../lib/translateFields'
import { describeTarget, getJob, startTranslation, type TranslateTarget } from '../lib/translateJobs'
import { translateSettings } from '../lib/translateSettings'

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const signedOut = () => json({ error: 'Sign in to the admin first' }, 401)

/** The settings as the drawer may see them: never the key */
function status() {
  const found = translateSettings()
  if ('problem' in found) return { enabled: false, problem: found.problem }
  return { enabled: true, provider: found.settings.provider, model: found.settings.model }
}

export const translateEndpoints: Endpoint[] = [
  {
    path: '/translate',
    method: 'get',
    handler: async (req) => (req.user ? json(status()) : signedOut()),
  },
  {
    path: '/translate',
    method: 'post',
    handler: async (req: PayloadRequest) => {
      if (!req.user) return signedOut()
      const found = translateSettings()
      if ('problem' in found) return json({ error: 'Translation is not set up on the server', key: found.problem }, 409)
      const body = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>

      const locales = (req.payload.config.localization ? req.payload.config.localization.localeCodes : []) as string[]
      const from = String(body.from ?? '')
      const to = [...new Set(Array.isArray(body.to) ? body.to.map(String) : [])].filter((code) => code !== from)
      if (!locales.includes(from)) return json({ error: `Unknown language: ${from}` }, 400)
      const unknown = to.filter((code) => !locales.includes(code))
      if (unknown.length) return json({ error: `Unknown language: ${unknown.join(', ')}` }, 400)
      if (!to.length) return json({ error: 'Pick at least one language to translate into' }, 400)
      const mode = body.mode === 'all' ? 'all' : 'empty'
      const hint = typeof body.hint === 'string' ? body.hint.slice(0, 1000) : undefined

      let target: TranslateTarget
      if (typeof body.global === 'string') target = { global: body.global }
      else if (typeof body.collection === 'string' && (typeof body.id === 'string' || typeof body.id === 'number')) target = { collection: body.collection, id: body.id }
      else return json({ error: 'Name a collection and document id, or a global' }, 400)
      const described = describeTarget(req.payload, target)
      if (!described || !hasTranslatableFields(described.fields)) return json({ error: 'Nothing here can be translated' }, 400)

      const job = startTranslation({ payload: req.payload, user: req.user, settings: found.settings, target, from, to, mode, hint })
      return json({ job }, 202)
    },
  },
  {
    path: '/translate/job/:id',
    method: 'get',
    handler: async (req) => {
      if (!req.user) return signedOut()
      const job = getJob(String(req.routeParams?.id ?? ''))
      return job ? json({ job }) : json({ job: null }, 404)
    },
  },
]
