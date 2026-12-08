import { describe, expect, it } from 'vitest'

import { LANDSCAPE, filesFor, firstFrameSrc, nextPromo, promoBackgroundUrl, promoSources } from '@/lib/promo'
import type { Media } from '@/payload-types'

const media = (m: Partial<Media>) => ({ id: 1, createdAt: '', updatedAt: '', ...m }) as Media

describe('promo video first frame', () => {
  it('asks for a start time, so Safari on iPhone draws the first frame before playback', () => {
    expect(firstFrameSrc('/api/v1/media/file/film.mp4')).toBe('/api/v1/media/file/film.mp4#t=0.001')
    expect(firstFrameSrc('https://cdn.example/film.mp4?v=2')).toBe('https://cdn.example/film.mp4?v=2#t=0.001')
  })
  it('leaves an address that already has a fragment alone', () => {
    expect(firstFrameSrc('/film.mp4#t=5')).toBe('/film.mp4#t=5')
  })
})

describe('promo background image', () => {
  it('keeps a GIF as uploaded, so it moves as it was made', () => {
    const gif = media({ url: '/file/loop.gif', mimeType: 'image/gif', sizes: { wide: { url: '/file/loop-1920x1080.gif' } } })
    expect(promoBackgroundUrl(gif)).toBe('/file/loop.gif')
  })
  it('takes the 1920px size of a still image, or the upload when it is smaller', () => {
    expect(promoBackgroundUrl(media({ url: '/file/big.jpg', mimeType: 'image/jpeg', sizes: { wide: { url: '/file/big-1920x1080.jpg' } } }))).toBe(
      '/file/big-1920x1080.jpg',
    )
    expect(promoBackgroundUrl(media({ url: '/file/small.png', mimeType: 'image/png', sizes: { wide: { url: null } } }))).toBe('/file/small.png')
  })
  it('gives nothing for no image, an unpopulated id or a video', () => {
    expect(promoBackgroundUrl(null)).toBeUndefined()
    expect(promoBackgroundUrl(7)).toBeUndefined()
    expect(promoBackgroundUrl(media({ url: '/file/film.mp4', mimeType: 'video/mp4' }))).toBeUndefined()
  })
})

describe('promo video sources', () => {
  const film = media({ url: '/file/film.mp4', mimeType: 'video/mp4' })
  const upright = media({ url: '/file/film-vertical.mp4', mimeType: 'video/mp4' })

  it('is the video alone when it has no vertical version', () => {
    expect(promoSources(film)).toEqual([{ src: '/file/film.mp4', type: 'video/mp4' }])
    expect(promoSources(film, null)).toEqual([{ src: '/file/film.mp4', type: 'video/mp4' }])
  })
  it('puts the landscape video first, for wide screens only, then the vertical one for every other screen', () => {
    expect(promoSources(film, upright)).toEqual([
      { src: '/file/film.mp4', type: 'video/mp4', media: LANDSCAPE },
      { src: '/file/film-vertical.mp4', type: 'video/mp4' },
    ])
  })
  it('is nothing without the video, even with a vertical version', () => {
    expect(promoSources(null, upright)).toEqual([])
    expect(promoSources(7)).toEqual([])
    expect(promoSources(media({ url: null }))).toEqual([])
  })
})

describe('next promo video', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('starts with the first for a browser that has seen none', () => {
    expect(nextPromo(list)?.id).toBe('a')
    expect(nextPromo(list, '')?.id).toBe('a')
  })
  it('brings the one after the last seen, round and round', () => {
    expect(nextPromo(list, 'a')?.id).toBe('b')
    expect(nextPromo(list, 'b')?.id).toBe('c')
    expect(nextPromo(list, 'c')?.id).toBe('a')
  })
  it('starts again with the first when the last seen video is gone', () => {
    expect(nextPromo(list, 'removed')?.id).toBe('a')
  })
  it('keeps showing a lone video, and has none to show for an empty list', () => {
    expect(nextPromo([{ id: 'a' }], 'a')?.id).toBe('a')
    expect(nextPromo([], 'a')).toBeUndefined()
  })
})

describe('promo video files per language', () => {
  const ru = { video: 1, videoVertical: 2 }

  it('plays a language\'s own video with its own vertical version, or none, never the Russian one', () => {
    expect(filesFor({ video: 3, videoVertical: 4 }, ru)).toEqual({ video: 3, videoVertical: 4 })
    expect(filesFor({ video: 3, videoVertical: null }, ru)).toEqual({ video: 3, videoVertical: null })
  })
  it('plays the Russian video and its vertical version in a language without a video of its own', () => {
    expect(filesFor({ video: null, videoVertical: 4 }, ru)).toBe(ru)
    expect(filesFor({}, ru)).toBe(ru)
  })
  it('keeps the Russian files in Russian', () => {
    expect(filesFor(ru)).toBe(ru)
  })
})
