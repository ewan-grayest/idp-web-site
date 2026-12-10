import { cookies } from 'next/headers'

import { HomeSliders } from '@/components/home/HomeSliders'
import { PromoVideo } from '@/components/promo/PromoVideo'
import { getHomeSlides } from '@/lib/homeSlides'
import { getLogos } from '@/lib/settings'
import { INTRO_COOKIE, PROMO_COOKIE } from '@/lib/site'
import { getPromoVideo } from '@/lib/studio'

/**
 * Page 1 · Home: two opposing sliders and the floating logo; when the visit begins here the promo video plays over them.
 * The video opens the site: it plays only on the first page of a browser session (every new visit), and only when that
 * page is Home, unless switched off in the admin. Home reached from another page of the site (the header logo, the menu,
 * the footer, Back) or after a visit that began elsewhere opens without it: every page marks the visit as begun
 * (noteVisitBegun in lib/visits, Ewan, 2026-11-29). /?intro plays it again (to check it or to show it to someone).
 * Its end, Close or a click on it show Home. Each showing brings the next video in Studio → Promo video (Ewan, 2026-12-08).
 */
export const dynamic = 'force-dynamic'

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ left, right }, jar, query, logos] = await Promise.all([getHomeSlides(), cookies(), searchParams, getLogos()])
  const asked = 'intro' in query
  const video = jar.has(INTRO_COOKIE) && !asked ? null : await getPromoVideo(jar.get(PROMO_COOKIE)?.value)
  // Switched off in Studio → Promo video: Home opens straight away, except for /?intro
  const intro = video && (video.firstVisit || asked) ? video : null
  return (
    <>
      {/* First in the page so keyboard and screen reader users meet it before the sliders behind it */}
      {intro && (
        <PromoVideo
          key={intro.id}
          id={intro.id}
          sources={intro.sources}
          placeholder={intro.placeholder}
          autoplay={intro.autoplay}
          sound={intro.sound}
          background={intro.background}
          backgroundFocus={intro.backgroundFocus}
          intro
        />
      )}
      <HomeSliders left={left} right={right} logo={logos.home} />
    </>
  )
}
