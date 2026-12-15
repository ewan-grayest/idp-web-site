import { expect, test, type APIRequestContext } from '@playwright/test'

import { accountFor, password } from './accounts'

// Logos uploaded in «Настройки сайта и интеграции» → «Логотип» (Ewan, 2026-12-10): the header 0.1.1, with an optional
// version for the dark theme, also in the site menu; and Home 1.1. Without them, both places keep the «ID» square.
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

test('Without uploaded logos, the header and Home keep the «ID» square', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-spec="1.1"]')).toHaveText('ID')
  await expect(page.locator('[data-spec="1.1"] img')).toHaveCount(0)
  await page.goto('/studio')
  await expect(page.locator('header [data-spec="0.1.1"]')).toHaveText('ID')
  await expect(page.locator('header [data-spec="0.1.1"] img')).toHaveCount(0)
})

test('The Home logo replaces the square in the middle of Home and still opens Studio', async ({ page, request }) => {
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

test('The header logo shows on every page and in the menu, one file for each theme', async ({ page, request }) => {
  const light = await upload(request, 'e2e-logo-light.svg', svg('#1c1b19', 200, 60))
  const dark = await upload(request, 'e2e-logo-dark.svg', svg('#e6e1d8', 200, 60))
  await setLogos(request, { headerLogo: light.id, headerLogoDark: dark.id })

  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/studio')
  const logo = page.locator('header [data-spec="0.1.1"]')
  const forLight = logo.locator(`img[src="${light.url}"]`)
  const forDark = logo.locator(`img[src="${dark.url}"]`)
  await expect(forLight).toBeVisible()
  await expect(forDark).toBeHidden()
  await expect(logo).toHaveAttribute('aria-label', 'ID project, на главную')
  // A tap target, and as high as the square it replaces
  const box = (await forLight.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.width).toBeLessThanOrEqual(160.5)

  // The system's dark setting, with no theme picked on the site: CSS alone swaps the files
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(forDark).toBeVisible()
  await expect(forLight).toBeHidden()

  // The theme picked on the site wins over the system. The theme button reads the system setting as the page loads,
  // once its script runs: until then it offers the dark theme, so wait for it to offer the light one before clicking
  await page.reload()
  const themeSwitch = page.locator('header [data-theme-switch]')
  await expect(themeSwitch).toHaveAttribute('aria-label', 'Светлая тема')
  await themeSwitch.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(forLight).toBeVisible()
  await expect(forDark).toBeHidden()

  // The site menu shows the same logo
  await page.locator('[data-site-menu]').click()
  await expect(page.locator(`[data-site-menu-panel] img[src="${light.url}"]`)).toBeVisible()
  await page.keyboard.press('Escape')

  await logo.click()
  await expect(page).toHaveURL(/\/$/)
})

test('A header logo without a dark version shows in both themes', async ({ page, request }) => {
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
