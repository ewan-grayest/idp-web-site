/**
 * Sends one batch of texts to the translation model and returns its answer. GigaChat or any OpenAI-compatible chat
 * API (src/lib/translateSettings.ts). Server only.
 *
 * GigaChat's servers use the Russian Trusted Root CA, which Node.js does not trust: it is added for GigaChat's own
 * requests only (src/lib/russianRootCa.ts), so the rest of the site trusts what it always did.
 */
import { randomUUID } from 'node:crypto'
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'

import type { ChatMessage } from './translatePrompt'
import { RUSSIAN_TRUSTED_ROOT_CA } from './russianRootCa'
import type { TranslateSettings } from './translateSettings'

/** Why a request failed, as a message key of the admin's translate drawer */
export type ServiceErrorKey = 'auth' | 'quota' | 'busy' | 'tls' | 'network' | 'timeout' | 'service' | 'reply'

export class TranslateServiceError extends Error {
  constructor(
    readonly key: ServiceErrorKey,
    message: string,
    readonly vars: Record<string, string | number> = {},
  ) {
    super(message)
  }
  /** Errors that the next language or batch would only repeat */
  get stopsAll() {
    return this.key === 'auth' || this.key === 'quota' || this.key === 'tls'
  }
}

const REQUEST_TIMEOUT_MS = 180_000

let gigachatCa: string[] | undefined
/** The usual roots (with NODE_EXTRA_CA_CERTS where Node can say), plus the Russian root */
const gigachatTrust = () =>
  (gigachatCa ??= [...((tls as { getCACertificates?: (t: string) => string[] }).getCACertificates?.('default') ?? tls.rootCertificates), RUSSIAN_TRUSTED_ROOT_CA])

type Reply = { status: number; body: string; headers: http.IncomingHttpHeaders }

/** One POST, with its own time limit; `ca` replaces the trusted roots for this request */
export function post(url: string, init: { headers: Record<string, string>; body: string; ca?: string[]; timeoutMs?: number }): Promise<Reply> {
  const target = new URL(url)
  const client = target.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = client.request(
      target,
      {
        method: 'POST',
        headers: { 'Content-Length': Buffer.byteLength(init.body).toString(), ...init.headers },
        ...(init.ca && target.protocol === 'https:' ? { ca: init.ca } : {}),
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8'), headers: res.headers }))
        res.on('error', reject)
      },
    )
    req.setTimeout(init.timeoutMs ?? REQUEST_TIMEOUT_MS, () => req.destroy(new TranslateServiceError('timeout', `No answer from ${target.host}`, { host: target.host })))
    req.on('error', (e) => reject(e))
    req.end(init.body)
  })
}

/** A connection error as one of ours, naming the host */
function connectionError(e: unknown, url: string): TranslateServiceError {
  if (e instanceof TranslateServiceError) return e
  const host = new URL(url).host
  const code = (e as { code?: string })?.code ?? ''
  const message = e instanceof Error ? e.message : String(e)
  if (/CERT|SELF_SIGNED|UNABLE_TO|ERR_TLS/i.test(code) || /certificate/i.test(message)) return new TranslateServiceError('tls', `${host}: ${message}`, { host, detail: code || message })
  return new TranslateServiceError('network', `${host}: ${message}`, { host, detail: code || message })
}

/** A short piece of a service's error answer, for the message */
const excerpt = (body: string) => {
  try {
    const parsed = JSON.parse(body) as { message?: unknown; error?: unknown }
    const m = parsed.message ?? (typeof parsed.error === 'object' && parsed.error ? (parsed.error as { message?: unknown }).message : parsed.error)
    if (typeof m === 'string') return m.slice(0, 300)
  } catch {}
  return body.replace(/\s+/g, ' ').trim().slice(0, 300)
}

function statusError(reply: Reply, host: string): TranslateServiceError {
  const vars = { host, status: reply.status, detail: excerpt(reply.body) }
  if (reply.status === 401 || reply.status === 403) return new TranslateServiceError('auth', `${host} refused the key (${reply.status})`, vars)
  if (reply.status === 402) return new TranslateServiceError('quota', `${host}: no tokens left (402)`, vars)
  if (reply.status === 429) return new TranslateServiceError('busy', `${host}: too many requests (429)`, vars)
  return new TranslateServiceError('service', `${host} answered ${reply.status}: ${vars.detail}`, vars)
}

/** GigaChat access tokens live 30 minutes; one is kept per key until shortly before it ends */
const tokens = new Map<string, { token: string; expiresAt: number }>()

async function gigachatToken(s: TranslateSettings, fresh = false): Promise<string> {
  const id = `${s.authUrl}\u0000${s.scope}\u0000${s.apiKey}`
  const kept = tokens.get(id)
  if (!fresh && kept && kept.expiresAt - 60_000 > Date.now()) return kept.token
  let reply: Reply
  try {
    reply = await post(s.authUrl, {
      headers: {
        // The «Authorization key» is already Base64 of client id and secret
        Authorization: `Basic ${s.apiKey.replace(/^Basic\s+/i, '')}`,
        RqUID: randomUUID(),
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({ scope: s.scope }).toString(),
      ca: gigachatTrust(),
      timeoutMs: 30_000,
    })
  } catch (e) {
    throw connectionError(e, s.authUrl)
  }
  const host = new URL(s.authUrl).host
  if (reply.status === 400 || reply.status === 401 || reply.status === 403) {
    throw new TranslateServiceError('auth', `${host} refused the key (${reply.status})`, { host, status: reply.status, detail: excerpt(reply.body) })
  }
  if (reply.status !== 200) throw statusError(reply, host)
  const parsed = JSON.parse(reply.body) as { access_token?: string; expires_at?: number }
  if (!parsed.access_token) throw new TranslateServiceError('service', `${host} sent no token`, { host, status: reply.status, detail: excerpt(reply.body) })
  // expires_at is in milliseconds; take 30 minutes if it is missing or looks like seconds
  const expiresAt = parsed.expires_at && parsed.expires_at > 1e12 ? parsed.expires_at : Date.now() + 30 * 60_000
  tokens.set(id, { token: parsed.access_token, expiresAt })
  return parsed.access_token
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * The model's answer to the messages. Retries a busy or failing service twice, a little later each time, and fetches
 * a new GigaChat token once if the old one was refused.
 */
export async function chat(s: TranslateSettings, messages: ChatMessage[], opts: { retryDelaysMs?: number[] } = {}): Promise<string> {
  const url = `${s.apiUrl}/chat/completions`
  const host = new URL(url).host
  const body = JSON.stringify({ model: s.model, messages, temperature: 0.2, max_tokens: 4096, stream: false })
  const delays = opts.retryDelaysMs ?? [3_000, 10_000]
  let refreshed = false
  for (let attempt = 0; ; attempt++) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
    if (s.provider === 'gigachat') headers.Authorization = `Bearer ${await gigachatToken(s, refreshed)}`
    else if (s.apiKey) headers.Authorization = `Bearer ${s.apiKey}`
    let reply: Reply
    try {
      reply = await post(url, { headers, body, ca: s.provider === 'gigachat' ? gigachatTrust() : undefined })
    } catch (e) {
      const error = connectionError(e, url)
      if ((error.key === 'network' || error.key === 'timeout') && attempt < delays.length) {
        await pause(delays[attempt])
        continue
      }
      throw error
    }
    if (reply.status === 401 && s.provider === 'gigachat' && !refreshed) {
      refreshed = true
      continue
    }
    if ((reply.status === 429 || reply.status >= 500) && attempt < delays.length) {
      const after = Number(reply.headers['retry-after'])
      await pause(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 60_000) : delays[attempt])
      continue
    }
    if (reply.status !== 200) throw statusError(reply, host)
    let content: unknown
    try {
      content = (JSON.parse(reply.body) as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content
    } catch {}
    if (typeof content !== 'string' || !content.trim()) {
      throw new TranslateServiceError('reply', `${host} sent no text`, { host, detail: excerpt(reply.body) })
    }
    return content
  }
}

/** Forgets kept GigaChat tokens (tests) */
export const forgetTokens = () => tokens.clear()
