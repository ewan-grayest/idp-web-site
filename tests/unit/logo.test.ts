import { describe, expect, it } from 'vitest'

import { headerLogoOf, logoOf } from '@/lib/logo'
import type { Media } from '@/payload-types'

const media = (m: Partial<Media>) => ({ id: 1, createdAt: '', updatedAt: '', ...m }) as Media

const png = media({
  url: '/file/logo.png',
  mimeType: 'image/png',
  width: 2000,
  height: 600,
  sizes: { thumb: { url: '/file/logo-640x192.png', width: 640, height: 192 } },
})
const light = media({ id: 2, url: '/file/light.svg', mimeType: 'image/svg+xml', width: 120, height: 40 })

describe('logo file', () => {
  it('takes the 640px copy of a large image, with its size', () => {
    expect(logoOf(png)).toEqual({ src: '/file/logo-640x192.png', width: 640, height: 192 })
  })
  it('takes the upload when it is smaller than the copy, or an SVG', () => {
    expect(logoOf(media({ url: '/file/small.png', mimeType: 'image/png', width: 200, height: 80, sizes: { thumb: { url: null } } }))).toEqual({
      src: '/file/small.png',
      width: 200,
      height: 80,
    })
    expect(logoOf(light)).toEqual({ src: '/file/light.svg', width: 120, height: 40 })
  })
  it('keeps a GIF as uploaded, so it moves as it was made', () => {
    const gif = media({ url: '/file/logo.gif', mimeType: 'image/gif', width: 900, height: 300, sizes: { thumb: { url: '/file/logo-640x213.gif', width: 640, height: 213 } } })
    expect(logoOf(gif)).toEqual({ src: '/file/logo.gif', width: 900, height: 300 })
  })
  it('leaves the size out when the file has none', () => {
    expect(logoOf(media({ url: '/file/mark.svg', mimeType: 'image/svg+xml', width: null, height: null }))).toEqual({ src: '/file/mark.svg' })
  })
  it('gives nothing for no file, an unpopulated id or a video', () => {
    expect(logoOf(null)).toBeUndefined()
    expect(logoOf(undefined)).toBeUndefined()
    expect(logoOf(7)).toBeUndefined()
    expect(logoOf(media({ url: '/file/film.mp4', mimeType: 'video/mp4' }))).toBeUndefined()
    expect(logoOf(media({ url: null, mimeType: 'image/png' }))).toBeUndefined()
  })
})

describe('header logo for each theme', () => {
  it('shows the «ID» square when neither file is uploaded', () => {
    expect(headerLogoOf(null, undefined)).toBeUndefined()
    expect(headerLogoOf(3, 4)).toBeUndefined()
  })
  it('uses one file in both themes when only one is uploaded', () => {
    const one = logoOf(png)
    expect(headerLogoOf(png, null)).toEqual({ light: one, dark: one })
    expect(headerLogoOf(null, png)).toEqual({ light: one, dark: one })
  })
  it('gives each theme its own file when both are uploaded', () => {
    expect(headerLogoOf(png, light)).toEqual({ light: logoOf(png), dark: logoOf(light) })
  })
})
