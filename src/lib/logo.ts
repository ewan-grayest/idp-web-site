import type { Media } from '@/payload-types'

/**
 * Logos uploaded in «Настройки сайта и интеграции» → «Логотип» (Ewan, 2026-12-10): the header logo 0.1.1, with an
 * optional light version for the slate header (`dark`, field `headerLogoDark`), and the Home logo 1.1. Each place
 * without one keeps the round «ID» mark.
 */

/** One logo file, as an <img> needs it. Width and height are the file's own, so the page keeps room for it. */
export type Logo = { src: string; width?: number; height?: number }

/** Header logo 0.1.1: `light` is the main file, `dark` the one for dark backgrounds, which the slate header always
 * uses; the same file twice when only one of the two is uploaded. */
export type HeaderLogo = { light: Logo; dark: Logo }

/**
 * The file a logo shows: the 640px copy made on upload, which is sharp at twice the size the site draws it, or the file
 * as uploaded when it is smaller than that, an SVG (never resized) or a GIF (kept as uploaded, so it moves as it was
 * made). Nothing for no file, an unpopulated id or a file that is not an image.
 */
export function logoOf(m: Media | number | null | undefined): Logo | undefined {
  if (!m || typeof m !== 'object' || !m.url || !m.mimeType?.startsWith('image/')) return undefined
  const thumb = m.mimeType === 'image/gif' ? undefined : m.sizes?.thumb
  const file = thumb?.url ? thumb : m
  return { src: file.url!, width: file.width ?? undefined, height: file.height ?? undefined }
}

/** The header logo for both themes; a theme without a file of its own shows the other one. */
export function headerLogoOf(light: Media | number | null | undefined, dark: Media | number | null | undefined): HeaderLogo | undefined {
  const l = logoOf(light)
  const d = logoOf(dark)
  if (!l && !d) return undefined
  return { light: (l ?? d)!, dark: (d ?? l)! }
}
