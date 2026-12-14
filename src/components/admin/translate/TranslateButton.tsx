'use client'
/* «Перевести» beside «Сохранить» on every entry with translatable fields (src/collections/translate.ts), and its
   drawer: from the content language being edited into the languages ticked, empty fields only or all of them.
   The languages come from the site's localization config, so a language added later shows up here by itself.
   The server translates the saved entry in the background (src/lib/translateJobs.ts); the drawer follows it. */
import {
  Banner,
  Button,
  Drawer,
  useConfig,
  useDocumentInfo,
  useDrawerSlug,
  useEditDepth,
  useFormModified,
  useLocale,
  useModal,
  useTranslation,
} from '@payloadcms/ui'
import React, { useCallback, useEffect, useMemo, useState } from 'react'

import type { JobLanguage, TranslateJob } from '@/lib/translateJobs'
import styles from './Translate.module.css'
import { translateTexts, type TranslateTexts } from './texts'

type Status = { enabled: true; provider: string; model: string } | { enabled: false; problem: string }
type Vars = Record<string, string | number | undefined>

function useTexts(): TranslateTexts {
  const { i18n } = useTranslation()
  return (translateTexts as Record<string, TranslateTexts>)[i18n.language] ?? translateTexts.en
}

const errorText = (t: TranslateTexts, error?: { key: string; vars?: Vars }) =>
  error ? ((t.errors as Record<string, ((v: Vars) => string) | undefined>)[error.key]?.(error.vars ?? {}) ?? `${error.key} ${JSON.stringify(error.vars ?? {})}`) : ''

export function TranslateButton() {
  const t = useTexts()
  const { i18n } = useTranslation()
  const { config } = useConfig()
  const { id, collectionSlug, globalSlug } = useDocumentInfo()
  const locale = useLocale()
  const modified = useFormModified()
  const depth = useEditDepth()
  const slug = useDrawerSlug('translate')
  const { openModal, closeModal } = useModal()
  const api = `${config.serverURL}${config.routes.api}/translate`

  /** Every content language, named in the admin language */
  const languages = useMemo(() => {
    const locales = config.localization ? config.localization.locales : []
    return locales.map((l) => {
      const label = typeof l === 'string' ? l : l.label
      const name = typeof label === 'string' ? label : ((label as Record<string, string>)?.[i18n.language] ?? Object.values(label ?? {})[0])
      return { code: typeof l === 'string' ? l : l.code, name: name || (typeof l === 'string' ? l : l.code) }
    })
  }, [config.localization, i18n.language])
  const nameOf = (code: string) => languages.find((l) => l.code === code)?.name ?? code
  const others = languages.filter((l) => l.code !== locale.code)

  const [status, setStatus] = useState<Status | null>(null)
  const [targets, setTargets] = useState<string[]>([])
  const [mode, setMode] = useState<'empty' | 'all'>('empty')
  const [hint, setHint] = useState('')
  const [job, setJob] = useState<TranslateJob | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Every other language ticked, afresh whenever the language being edited changes
  useEffect(() => setTargets(languages.filter((l) => l.code !== locale.code).map((l) => l.code)), [languages, locale.code])

  const open = useCallback(async () => {
    setError('')
    openModal(slug)
    setStatus(null)
    try {
      const res = await fetch(api, { credentials: 'include', cache: 'no-store' })
      setStatus(res.ok ? ((await res.json()) as Status) : { enabled: false, problem: 'translateOff' })
    } catch {
      setStatus({ enabled: false, problem: 'translateOff' })
    }
  }, [api, openModal, slug])

  // Follows the task until every language is done
  useEffect(() => {
    if (!job || job.status === 'done') return
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${api}/job/${job.id}`, { credentials: 'include', cache: 'no-store' })
        if (res.status === 404) {
          setJob(null)
          setError(t.errors.lost())
          return
        }
        if (res.ok) setJob(((await res.json()) as { job: TranslateJob }).job)
      } catch {
        // A missed answer: the next one will do
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [api, job, t])

  const start = async () => {
    setError('')
    setBusy(true)
    try {
      const res = await fetch(api, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(globalSlug ? { global: globalSlug } : { collection: collectionSlug, id }), from: locale.code, to: targets, mode, hint }),
      })
      const body = (await res.json().catch(() => ({}))) as { job?: TranslateJob; error?: string; key?: string }
      if (res.ok && body.job) setJob(body.job)
      else setError(body.key && t.problems[body.key] ? t.problems[body.key] : t.errors.request({ detail: body.error ?? res.statusText }))
    } catch (e) {
      setError(t.errors.request({ detail: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  const running = !!job && job.status !== 'done'
  const isNew = !globalSlug && id == null
  const blocked = isNew ? t.newDoc : modified ? t.unsaved : ''
  // Languages to open and read once the task is over: those it filled, and those that had nothing left to fill
  const readable = job?.status === 'done' ? job.languages.filter((l) => l.status === 'done' || l.status === 'nothing') : []

  const line = (l: JobLanguage) => {
    const text = t.status[l.status]({ part: l.part, parts: l.parts, written: l.written, missed: l.missed })
    return l.status === 'failed' && l.error ? `${text}: ${errorText(t, l.error)}` : text
  }

  /** The entry in another content language: Payload reads it from the address */
  const hrefFor = (code: string) => {
    if (typeof window === 'undefined') return '#'
    const url = new URL(window.location.href)
    url.searchParams.set('locale', code)
    return `${url.pathname}${url.search}`
  }

  return (
    <>
      <Button buttonStyle="secondary" size="medium" margin={false} onClick={open} className={styles.trigger} id="translate-open">
        {t.button}
      </Button>
      <Drawer slug={slug} title={t.title} className={styles.drawer}>
        <div className={styles.body} data-testid="translate-drawer">
          <p className={styles.intro}>{t.intro(locale.code ? nameOf(locale.code) : '')}</p>

          {status === null ? (
            <p className={styles.muted}>{t.checking}</p>
          ) : !status.enabled ? (
            <Banner type="error">
              {t.problems[status.problem] ?? status.problem} {t.problemsNote}
            </Banner>
          ) : (
            <p className={styles.muted}>{t.service(t.providers[status.provider] ?? status.provider, status.model)}</p>
          )}

          <div className={styles.row}>
            <span className={styles.label}>{t.from}</span>
            <span>
              <strong>{nameOf(locale.code)}</strong> <span className={styles.muted}>{t.fromNote}</span>
            </span>
          </div>

          <fieldset className={styles.group} disabled={running}>
            <legend className={styles.label}>{t.to}</legend>
            {others.map((l) => (
              <label key={l.code} className={styles.choice}>
                <input
                  type="checkbox"
                  name="translate-to"
                  value={l.code}
                  checked={targets.includes(l.code)}
                  onChange={(e) => setTargets((now) => (e.target.checked ? [...now, l.code] : now.filter((c) => c !== l.code)))}
                />
                <span>{l.name}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.group} disabled={running}>
            <legend className={styles.label}>{t.mode}</legend>
            <label className={styles.choice}>
              <input type="radio" name="translate-mode" value="empty" checked={mode === 'empty'} onChange={() => setMode('empty')} />
              <span>
                {t.modeEmpty} <span className={styles.muted}>{t.modeEmptyNote}</span>
              </span>
            </label>
            <label className={styles.choice}>
              <input type="radio" name="translate-mode" value="all" checked={mode === 'all'} onChange={() => setMode('all')} />
              <span>
                {t.modeAll} <span className={styles.muted}>{t.modeAllNote}</span>
              </span>
            </label>
          </fieldset>

          <label className={styles.hint}>
            <span className={styles.label}>{t.hint}</span>
            <textarea rows={2} value={hint} maxLength={1000} placeholder={t.hintPlaceholder} onChange={(e) => setHint(e.target.value)} disabled={running} />
          </label>

          {blocked && <Banner type="info">{blocked}</Banner>}
          {!targets.length && !running && <p className={styles.muted}>{t.noTargets}</p>}

          <div className={styles.actions}>
            <Button
              buttonStyle="primary"
              size="medium"
              margin={false}
              onClick={start}
              disabled={!status?.enabled || !!blocked || !targets.length || running || busy}
              id="translate-start"
            >
              {busy ? t.starting : job?.status === 'done' ? t.again : t.start}
            </Button>
            <Button buttonStyle="secondary" size="medium" margin={false} onClick={() => closeModal(slug)}>
              {t.close}
            </Button>
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          {job && (
            <div className={styles.progress} aria-live="polite" data-testid="translate-progress" data-status={job.status}>
              <ul>
                {job.languages.map((l) => (
                  <li key={l.code} data-language={l.code} data-status={l.status} className={styles[l.status]}>
                    <strong>{nameOf(l.code)}</strong>: {line(l)}
                  </li>
                ))}
              </ul>
              {readable.length > 0 && (
                <>
                  <p className={styles.muted}>{t.finished}</p>
                  {/* Only the page's own entry can be switched to another language by its address, not one in a drawer */}
                  {depth <= 1 && (
                    <div className={styles.actions}>
                      {readable.map((l) => (
                        <Button key={l.code} el="link" url={hrefFor(l.code)} buttonStyle="secondary" size="small" margin={false} onClick={() => closeModal(slug)}>
                          {t.open(nameOf(l.code))}
                        </Button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </Drawer>
    </>
  )
}
