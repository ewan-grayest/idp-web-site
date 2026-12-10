import { expect, test } from '@playwright/test'

// Free fonts (Ewan, 2026-11-11), served by the site itself: Source Serif 4 for titles and Inter for text, body at
// 16px (Ewan, 2026-12-10: the editorial studio design; Roboto at 10pt until then).

test('Pages render in the self-hosted Source Serif 4 and Inter', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('request', (req) => {
    if (req.resourceType() === 'font') fontRequests.push(req.url())
  })
  await page.goto('/studio')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)

  const body = await page.evaluate(() => {
    const style = getComputedStyle(document.body)
    return { family: style.fontFamily, size: style.fontSize }
  })
  expect(body.family).toMatch(/^"Inter Variable", Inter,/)
  expect(parseFloat(body.size)).toBe(16)
  const title = await page.locator('h1').first().evaluate((el) => getComputedStyle(el).fontFamily)
  expect(title).toMatch(/^"Source Serif 4 Variable"/)

  // The faces are loaded, in Cyrillic and in the weights the design uses, so nothing falls back to Arial or Georgia
  for (const weight of [400, 600, 700]) {
    expect(await page.evaluate((w) => document.fonts.check(`${w} 16px "Inter Variable"`, 'Студия'), weight)).toBe(true)
  }
  for (const weight of [600, 700]) {
    expect(await page.evaluate((w) => document.fonts.check(`${w} 40px "Source Serif 4 Variable"`, 'Миссия'), weight)).toBe(true)
  }
  // Every font comes from the site, none from a font service
  expect(fontRequests.length).toBeGreaterThan(0)
  for (const url of fontRequests) expect(new URL(url).origin).toBe(new URL(page.url()).origin)
})
