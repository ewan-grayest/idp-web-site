import type { Media } from '@/payload-types'

/**
 * One <source> of the promo video (page 2). `media`: the screens it is for; the browser takes the first source that
 * fits, so a source with no `media` serves every screen the ones before it did not.
 */
export type VideoSource = { src: string; type?: string; media?: string }

/**
 * Which screens the landscape video is for when the video has a vertical version: wider than tall. Phones and tablets
 * held upright skip it and take the vertical one (Ewan, 2026-12-08). It sits first, so a browser that ignores `media` on
 * a video's sources (before Chrome and Firefox 120) plays the landscape video everywhere, as the site did before.
 * The browser chooses once, as the video loads: turning the phone later keeps the video it began with.
 */
export const LANDSCAPE = '(orientation: landscape)'

const fileSource = (file: Media | number | null | undefined): VideoSource | undefined =>
  file && typeof file === 'object' && file.url ? { src: file.url, type: file.mimeType ?? undefined } : undefined

/** The sources of one video in Studio → Promo video: the video, and its vertical version for phones if there is one. */
export function promoSources(video: Media | number | null | undefined, vertical?: Media | number | null): VideoSource[] {
  const main = fileSource(video)
  if (!main) return []
  const upright = fileSource(vertical)
  return upright ? [{ ...main, media: LANDSCAPE }, upright] : [main]
}

/** The files of one video in Studio → Promo video, in one language */
export type PromoFiles = { video?: Media | number | null; videoVertical?: Media | number | null }

/**
 * The files a language plays: its own video with its own vertical version, or none; a language without a video of its
 * own plays the Russian one, with the Russian vertical version. So a phone never mixes two languages' films.
 */
export const filesFor = (own: PromoFiles, russian?: PromoFiles): PromoFiles => (own.video || !russian ? own : russian)

/**
 * The promo video to show: the one after the video this browser showed last (the `idp-promo` cookie), round and round,
 * so every showing, over Home or at /promo, brings the next one (Ewan, 2026-12-08). The first one for a browser that has
 * seen none, or whose last video has since been removed or hidden.
 */
export function nextPromo<T extends { id: string }>(videos: T[], last?: string): T | undefined {
  if (!videos.length) return undefined
  const k = last ? videos.findIndex((v) => v.id === last) : -1
  return videos[(k + 1) % videos.length]
}

/**
 * The address that shows the video's first frame before it plays, the background when no image is chosen
 * (Studio → Promo video, Ewan, 2026-11-12). Most browsers draw the first frame once the start of the file has loaded,
 * but Safari on iPhone and iPad draws nothing until playback unless the address names a start time, hence `#t=0.001`.
 * An address that already has a fragment keeps it.
 */
export const firstFrameSrc = (src: string) => (src.includes('#') ? src : `${src}#t=0.001`)

/**
 * The background image shown until the promo video starts. A GIF stays the uploaded file, so it moves as it was made;
 * other images come at the 1920px size made on upload, or as uploaded when they are smaller than that.
 */
export function promoBackgroundUrl(image: Media | number | null | undefined) {
  if (!image || typeof image !== 'object' || !image.url) return undefined
  if (!image.mimeType?.startsWith('image/')) return undefined
  if (image.mimeType === 'image/gif') return image.url
  return image.sizes?.wide?.url || image.url
}
