import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import { PromoVideo } from '@/components/promo/PromoVideo'
import { getT } from '@/i18n/server'
import { PROMO_COOKIE } from '@/lib/site'
import { getPromoVideo } from '@/lib/studio'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).pages[2] }
}

/**
 * Page 2 · Promo: full-screen studio video (the uploads in Студия → Промо-видео). Home also plays it on the first visit.
 * Its end, Close or a click on it go Home. Each opening brings the next video in the list (Ewan, 2026-12-08).
 */
export default async function PromoPage() {
  const jar = await cookies()
  const { id, sources, placeholder, autoplay, sound, background, backgroundFocus } = await getPromoVideo(jar.get(PROMO_COOKIE)?.value)
  return (
    <PromoVideo
      key={id}
      id={id}
      sources={sources}
      placeholder={placeholder}
      autoplay={autoplay}
      sound={sound}
      background={background}
      backgroundFocus={backgroundFocus}
    />
  )
}
