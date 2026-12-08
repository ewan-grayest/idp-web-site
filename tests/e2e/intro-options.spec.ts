import fs from 'node:fs'

import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { accountFor, password } from './accounts'

// Студия → Промо-видео: show over Home on the first visit, start by itself, with sound (all on by default), and the list
// of videos (Ewan, 2026-12-08): one per showing, in turn, each with a vertical version for phones, a file per language
// and the background until it starts (its first frame by default).
// These change the site for everyone, so playwright.config.ts runs this file on its own after the other tests.
test.describe.configure({ mode: 'serial' })

type Row = { id?: string; video: number; videoVertical?: number | null; show?: boolean; background?: 'frame' | 'image'; backgroundImage?: number | null }

type Options = {
  introOnFirstVisit?: boolean
  promoAutoplay?: boolean
  promoSound?: boolean
  promoVideos?: Row[]
}

async function login(request: APIRequestContext) {
  await request.post('/api/v1/users/login', { data: { email: accountFor(test.info().project.name), password } })
}

/** Saves the options, in Russian unless `locale` says otherwise, and gives back the list as saved */
async function setOptions(request: APIRequestContext, data: Options, locale = 'ru'): Promise<Required<Row>[]> {
  await login(request)
  const saved = await request.post(`/api/v1/globals/studio?locale=${locale}`, { data })
  expect(saved.ok(), await saved.text()).toBeTruthy()
  return (await saved.json()).result.promoVideos ?? []
}

test.afterEach(async ({ request }) => {
  await setOptions(request, { introOnFirstVisit: true, promoAutoplay: true, promoSound: true, promoVideos: [] })
})

// A 16×9 GIF of two frames, green then grey
const gif = Buffer.from(
  'R0lGODlhEAAJAIAAAExpcY3GPyH/C05FVFNDQVBFMi4wAwEAAAAh+QQFFAAAACwAAAAAEAAJAAACCoyPqcvtD6OclBUAIfkEBRQAAAAsAAAAABAACQCATGlx0tLSAgqMj6nL7Q+jnJQVADs=',
  'base64',
)
// The placeholder clip stands in for the studio's videos. WebM: the Chromium the tests run may not play H.264
const clip = fs.readFileSync('public/promo-placeholder.webm')

/** Uploads made for these tests, by name, deleted at the end */
const files: Record<string, number> = {}

async function upload(request: APIRequestContext, name: string, mimeType: string, buffer: Buffer) {
  const made = await request.post('/api/v1/media', { multipart: { file: { name, mimeType, buffer }, _payload: JSON.stringify({}) } })
  expect(made.status(), await made.text()).toBe(201)
  return (await made.json()).doc.id as number
}

test.beforeAll(async ({ request }) => {
  await login(request)
  for (const name of ['first', 'second', 'third', 'vertical', 'english']) {
    files[name] = await upload(request, `e2e-promo-${name}.webm`, 'video/webm', clip)
  }
  files.background = await upload(request, 'e2e-promo-background.gif', 'image/gif', gif)
})

test.afterAll(async ({ request }) => {
  await login(request)
  await request.post('/api/v1/globals/studio', { data: { promoVideos: [] } })
  for (const id of Object.values(files)) await request.delete(`/api/v1/media/${id}`)
})

const video = (page: Page) => page.locator('[data-spec="2"] video')
/** The file the browser chose for the video: its name in this file's uploads */
const playing = (page: Page) => video(page).evaluate((v: HTMLVideoElement) => /e2e-promo-(\w+?)(-\d+)?\.webm/.exec(v.currentSrc)?.[1] ?? v.currentSrc)

test('Switched off, Home opens straight away; /?intro and /promo still play the video', async ({ page, request }) => {
  await setOptions(request, { introOnFirstVisit: false })
  await page.goto('/')
  await expect(page.locator('[data-spec="1.2"]')).toBeVisible()
  await expect(page.locator('[data-spec="2"]')).toHaveCount(0)
  await page.goto('/?intro')
  const intro = page.locator('[data-spec="2"][data-intro]')
  await expect.poll(() => intro.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  await page.goto('/promo')
  await expect.poll(() => page.locator('[data-spec="2"] video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
})

test('Start on a click: the video waits on its first frame with the play button; a click anywhere on it starts it', async ({ page, request }) => {
  await setOptions(request, { promoAutoplay: false })
  for (const [path, target] of [
    ['/', '[data-spec="2.2"]'],
    ['/promo', '[data-promo-screen]'],
  ]) {
    await page.goto(path)
    const video = page.locator('[data-spec="2"] video')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(800)
    // Loaded up to its first frame, which shows, and stopped there
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(2)
    const [paused, at] = await video.evaluate((v: HTMLVideoElement) => [v.paused, v.currentTime])
    expect(paused).toBe(true)
    expect(at).toBeLessThan(0.1)
    await expect(page.locator('[data-spec="2.2"]')).toBeVisible()
    await page.locator(target).click({ position: target === '[data-promo-screen]' ? { x: 100, y: 200 } : undefined })
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
    await expect(page.locator('[data-spec="2"]')).toBeVisible()
  }
})

test('A background image, a GIF too, shows until the video starts, then gives way to it', async ({ page, request }) => {
  await setOptions(request, { promoAutoplay: false, promoVideos: [{ video: files.first, background: 'image', backgroundImage: files.background }] })
  await page.goto('/')
  const background = page.locator('[data-spec="2"] [data-promo-background]')
  await expect(background.locator('img')).toBeVisible()
  await expect(background.locator('img')).toHaveAttribute('src', /e2e-promo-background(-\d+)?\.gif$/)
  await expect(background).not.toHaveAttribute('data-hidden')
  // No start time in the address: the image, not the first frame, is the background
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.currentSrc)).not.toContain('#t=')
  await page.locator('[data-spec="2.2"]').click()
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  await expect(background).toHaveAttribute('data-hidden', 'true')

  // Visitors who ask for less motion see the GIF's first frame, drawn still
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/promo')
  const still = page.locator('[data-promo-background] canvas')
  await expect(still).toBeVisible()
  await expect.poll(() => still.evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([16, 9])
  await expect(page.locator('[data-promo-background] img')).toBeHidden()
  // Over Home the intro does not start by itself for them, so the background stays with the play button
  await setOptions(request, { promoAutoplay: true })
  await page.goto('/?intro')
  await expect(page.locator('[data-spec="2.2"]')).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(page.locator('[data-promo-background]')).not.toHaveAttribute('data-hidden')
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
})

test('«Картинку» needs an image, and a video needs its Russian file', async ({ request }) => {
  await login(request)
  const noImage = await request.post('/api/v1/globals/studio', { data: { promoVideos: [{ video: files.first, background: 'image', backgroundImage: null }] } })
  expect(noImage.status()).toBe(400)
  const noVideo = await request.post('/api/v1/globals/studio', { data: { promoVideos: [{ video: null }] } })
  expect(noVideo.status()).toBe(400)
})

test('Each showing brings the next video in the list, round and round, hidden ones left out', async ({ page, context, request }) => {
  const rows = await setOptions(request, {
    promoVideos: [{ video: files.first }, { video: files.second, show: false }, { video: files.third }],
  })
  // The visit begins at Home: the first video
  await page.goto('/')
  await expect(page.locator('[data-spec="2"][data-intro]')).toBeVisible()
  await expect.poll(() => playing(page)).toBe('first')
  // Remembered for a year, by its row in the list
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === 'idp-promo')?.value).toBe(rows[0].id)
  const kept = (await context.cookies()).find((c) => c.name === 'idp-promo')!
  expect(kept.expires * 1000 - Date.now()).toBeGreaterThan(360 * 24 * 3600 * 1000)
  // The second is hidden: the third, then the first again
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('third')
  await page.goto('/?intro')
  await expect.poll(() => playing(page)).toBe('first')
  // A video removed from the list since: the list starts again
  await context.addCookies([{ name: 'idp-promo', value: 'gone', url: page.url() }])
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('first')
})

test('A screen taller than wide plays the vertical version; a wide one the video', async ({ page, request }) => {
  await setOptions(request, { promoVideos: [{ video: files.first, videoVertical: files.vertical }] })
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('first')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('vertical')
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  // A video without a vertical version fills a phone too
  await setOptions(request, { promoVideos: [{ video: files.second }] })
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('second')
})

test('The English site plays its own video; a language without one plays the Russian video', async ({ page, request }) => {
  const [row] = await setOptions(request, { promoVideos: [{ video: files.first, videoVertical: files.vertical }] })
  // As the admin saves it: its form shows a language's own files only, so an empty one is sent empty. Left out, the API
  // would copy the Russian file into English
  await setOptions(request, { promoVideos: [{ id: row.id, video: files.english, videoVertical: null }] }, 'en')
  await page.goto('/en/promo')
  await expect.poll(() => playing(page)).toBe('english')
  await page.goto('/zh/promo')
  await expect.poll(() => playing(page)).toBe('first')
  // Saving in English left the Russian video and its vertical version as they were
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('first')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/promo')
  await expect.poll(() => playing(page)).toBe('vertical')
  await page.goto('/zh/promo')
  await expect.poll(() => playing(page)).toBe('vertical')
  // The English video has no vertical version of its own: phones play it too, not the Russian vertical one
  await page.goto('/en/promo')
  await expect.poll(() => playing(page)).toBe('english')
})

test('Sound off: the video plays muted, with no hint, and the first click closes it without turning the sound on', async ({ page, request }) => {
  // The same stand-in for the browsers' no-sound-before-a-click rule as promo-sound.spec.ts
  await page.addInitScript(() => {
    let active = false
    for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, () => (active = true), true)
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted && !active) return Promise.reject(new DOMException('No sound before a click', 'NotAllowedError'))
      return play.call(this)
    }
  })
  await setOptions(request, { promoSound: false })
  await page.goto('/')
  const video = page.locator('[data-spec="2"][data-intro] video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
  await expect(page.locator('[data-sound-hint]')).toHaveCount(0)
  await page.evaluate(() => {
    const v = document.querySelector<HTMLVideoElement>('[data-spec="2"] video')!
    v.addEventListener('volumechange', () => !v.muted && document.documentElement.setAttribute('data-sound-was-on', ''))
  })
  // The first click on the video already closes it (with sound on, the first click only turns the sound on)
  await page.locator('[data-promo-screen]').click()
  await expect(page.locator('[data-spec="2"]')).toHaveCount(0)
  await expect(page.locator('[data-spec="1.2"]')).toBeVisible()
  await expect(page.locator('html[data-sound-was-on]')).toHaveCount(0)
})
