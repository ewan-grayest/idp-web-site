import { expect, test, type APIRequestContext } from '@playwright/test'

import { accountFor, password } from './accounts'

// Logos uploaded in «Настройки сайта и интеграции» → «Логотип» (Ewan, 2026-12-10): the header 0.1.1, with an optional
// light version for the slate header, also in the site menu; and Home 1.1. Without them, both places keep the «ID» mark.
// This changes the logo for everyone, so playwright.config.ts runs this file on its own after the other tests.

type Fields = { headerLogo?: number | null; headerLogoDark?: number | null; homeLogo?: number | null }

const svg = (fill: string, width: number, height: number) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${fill}"/></svg>`)

const uploaded: number[] = []

async function signIn(request: APIRequestContext) {
  const login = await request.post('/api/v1/users/login', { data: { email: accountFor(test.info().project.name), password } })
  expect(login.ok(), await login.text()).toBeTruthy()
}

async function upload(request: APIRequestContext, name: string, buffer: Buffer) {
  await signIn(request)
  const res = await request.post('/api/v1/media', { multipart: { file: { name, mimeType: 'image/svg+xml', buffer }, _payload: JSON.stringify({}) } })
  expect(res.status(), await res.text()).toBe(201)
  const doc = (await res.json()).doc as { id: number; url: string }
  uploaded.push(doc.id)
  return doc
}

async function setLogos(request: APIRequestContext, fields: Fields) {
  await signIn(request)
  const saved = await request.post('/api/v1/globals/site-settings', { data: fields })
  expect(saved.ok(), await saved.text()).toBeTruthy()
}

test.beforeEach(async ({ context, baseURL }) => {
  // No promo video over Home
  await context.addCookies([{ name: 'idp-intro-session', value: '1', url: baseURL! }])
})

test.afterEach(async ({ request }) => {
  await setLogos(request, { headerLogo: null, headerLogoDark: null, homeLogo: null })
  for (const id of uploaded.splice(0)) await request.delete(`/api/v1/media/${id}`)
})

test('Without uploaded logos, the header and Home keep the «ID» mark', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-spec="1.1"]')).toHaveText('ID')
  await expect(page.locator('[data-spec="1.1"] img')).toHaveCount(0)
  await page.goto('/studio')
  await expect(page.locator('header [data-spec="0.1.1"]')).toHaveText('ID')
  await expect(page.locator('header [data-spec="0.1.1"] img')).toHaveCount(0)
})

test('The Home logo replaces the mark in the middle of Home and still opens Studio', async ({ page, request }) => {
  const home = await upload(request, 'e2e-home-logo.svg', svg('#f5f2ec', 300, 120))
  await setLogos(request, { homeLogo: home.id })

  await page.goto('/')
  const link = page.locator('[data-spec="1.1"]')
  const img = link.locator('img')
  await expect(img).toBeVisible()
  await expect(img).toHaveAttribute('src', home.url)
  await expect(img).toHaveAttribute('alt', '')
  await expect(link).toHaveAttribute('aria-label', 'ID project: студия и команда')
  // Within the square's height and 280px, in the logo's own proportions
  const box = (await img.boundingBox())!
  expect(box.width).toBeLessThanOrEqual(280.5)
  expect(box.height).toBeLessThanOrEqual(132.5)
  expect(box.width / box.height).toBeCloseTo(300 / 120, 1)
  // The header keeps its square: each place has a file of its own
  await page.goto('/studio')
  await expect(page.locator('header [data-spec="0.1.1"]')).toHaveText('ID')

  await page.goto('/')
  await link.click()
  await expect(page).toHaveURL(/\/studio$/)
})

test('The header logo shows on every page and in the menu; the slate header shows the light version in both themes', async ({ page, request }) => {
  // The header is slate in both themes since the editorial studio design (Ewan, 2026-12-10), so the light version made
  // for dark backgrounds («Светлый вариант логотипа в шапке», field headerLogoDark) wins whenever there is one
  const main = await upload(request, 'e2e-logo-main.svg', svg('#1c1b19', 200, 60))
  const light = await upload(request, 'e2e-logo-light.svg', svg('#e6e1d8', 200, 60))
  await setLogos(request, { headerLogo: main.id, headerLogoDark: light.id })

  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/studio')
  const logo = page.locator('header [data-spec="0.1.1"]')
  const shown = logo.locator(`img[src="${light.url}"]`)
  await expect(shown).toBeVisible()
  await expect(logo.locator('img')).toHaveCount(1)
  await expect(logo).toHaveAttribute('aria-label', 'ID project, на главную')
  // A tap target, and as high as the mark it replaces
  const box = (await shown.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.width).toBeLessThanOrEqual(160.5)

  // The same in the dark theme
  await page.locator('header [data-theme-switch]').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(shown).toBeVisible()

  // The site menu shows the same logo
  await page.locator('[data-site-menu]').click()
  await expect(page.locator(`[data-site-menu-panel] img[src="${light.url}"]`)).toBeVisible()
  await page.keyboard.press('Escape')

  await logo.click()
  await expect(page).toHaveURL(/\/$/)
})

test('A header logo without a light version shows in both themes', async ({ page, request }) => {
  const only = await upload(request, 'e2e-logo-only.svg', svg('#8dc63f', 160, 60))
  await setLogos(request, { headerLogo: only.id })

  await page.goto('/studio')
  const imgs = page.locator('header [data-spec="0.1.1"] img')
  await expect(imgs).toHaveCount(1)
  await expect(imgs).toHaveAttribute('src', only.url)
  await page.locator('header [data-theme-switch]').click()
  await expect(imgs).toBeVisible()
})

test('The admin has the «Логотип» tab with the three fields', async ({ page }) => {
  await page.goto('/admin/login')
  await page.locator('#field-email').fill(accountFor(test.info().project.name))
  await page.locator('#field-password').fill(password)
  await page.locator('button[type=submit]').click()
  await expect(page).toHaveURL(/\/admin$/)

  await page.goto('/admin/globals/site-settings')
  await page.locator('.tabs-field__tab-button', { hasText: /^(Логотип|Logo|标志)$/ }).click()
  for (const name of ['headerLogo', 'headerLogoDark', 'homeLogo']) await expect(page.locator(`#field-${name}`)).toBeVisible()
})
