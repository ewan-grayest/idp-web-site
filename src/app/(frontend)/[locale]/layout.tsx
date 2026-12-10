import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
// Source Serif 4 for titles and Inter for text (Ewan, 2026-12-10; Roboto until then), self-hosted: no font CDN
// requests. Both are free under the SIL Open Font License 1.1, which allows commercial use and serving the files from
// our own site (the fonts must be free, Ewan, 2026-11-11). Variable fonts: one file per alphabet holds every weight, so
// any weight in the CSS or bold/italic in admin rich text renders as drawn. The browser fetches only the alphabets
// (Latin, Cyrillic, ...) and styles a page uses: about 55 KB of Cyrillic for a Russian page in both families.
import '@fontsource-variable/source-serif-4/wght.css'
import '@fontsource-variable/source-serif-4/wght-italic.css'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/inter/wght-italic.css'
import '@/styles/globals.css'

import { CookieNotice } from '@/components/shell/CookieNotice'
import { SiteChrome } from '@/components/shell/SiteChrome'
import { SpecInspector } from '@/components/shared/SpecInspector'
import { siteUrl } from '@/lib/hosting'
import { I18nProvider } from '@/i18n/client'
import { locales, localePath, PATH_HEADER } from '@/i18n/locales'
import { getLocale, getT } from '@/i18n/server'
import { getContacts } from '@/lib/pages'
import { getLogos } from '@/lib/settings'
import { themeScript } from '@/lib/theme'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = await getT()
  // The address without its language prefix, passed on by src/proxy.ts
  const path = (await headers()).get(PATH_HEADER) || '/'
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: 'ID project', template: '%s · ID project' },
    description: t.meta.description,
    // Search engines: this page's address in each language
    alternates: {
      canonical: localePath(locale, path),
      languages: { ...Object.fromEntries(locales.map((l) => [l, localePath(l, path)])), 'x-default': path },
    },
    openGraph: { locale },
  }
}

export const viewport: Viewport = {
  // The slate header, in both themes (--c-slate)
  themeColor: '#303b4b',
}

// ?ids=1 shows the spec's component IDs as green badges, for traceability review
const showIdsScript = `if(new URLSearchParams(location.search).has('ids'))document.documentElement.setAttribute('data-show-ids','')`

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
  const [locale, contacts, logos] = await Promise.all([getLocale(), getContacts(), getLogos()])
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + ';' + showIdsScript }} />
      </head>
      <body>
        <I18nProvider locale={locale}>
          <SiteChrome contacts={contacts} logo={logos.header}>
            {children}
          </SiteChrome>
          <CookieNotice />
          <SpecInspector />
        </I18nProvider>
      </body>
    </html>
  )
}
