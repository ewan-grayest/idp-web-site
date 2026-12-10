import { cache } from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { resolveLimits } from './limits'
import { headerLogoOf, logoOf } from './logo'
import { asVisitor } from './published'

export const getSettings = cache(async () => {
  const payload = await getPayload({ config })
  const s = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  return { ...s, limits: resolveLimits(s.limits), mapProvider: 'yandex' as const } // 152-ФЗ: Google Maps is no longer offered (see SiteSettings)
})

/**
 * Logos from «Настройки сайта и интеграции» → «Логотип» (lib/logo.ts): the header's 0.1.1, also in the site menu, and
 * Home's 1.1. Undefined where none is uploaded: that place keeps the «ID» square.
 */
export const getLogos = cache(async () => {
  const payload = await getPayload({ config })
  const s = await payload.findGlobal({
    ...asVisitor,
    slug: 'site-settings',
    depth: 1,
    select: { headerLogo: true, headerLogoDark: true, homeLogo: true },
  })
  return { header: headerLogoOf(s.headerLogo, s.headerLogoDark), home: logoOf(s.homeLogo) }
})
