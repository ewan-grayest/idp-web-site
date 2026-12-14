import { expect, test, type Page } from '@playwright/test'

import { password, translatorFor } from './accounts'

/*
 * «Перевести» on an entry (Ewan, 2026-12-14): AI translation from the content language being edited into the others.
 * The test site talks to a stand-in service (tests/e2e/mock-translator.mjs) that marks each text [EN] or [ZH].
 */

async function signIn(page: Page, project: string) {
  await page.goto('/admin/login')
  await page.locator('#field-email').fill(translatorFor(project))
  await page.locator('#field-password').fill(password)
  await page.locator('button[type=submit]').click()
  await expect(page).toHaveURL(/\/admin$/)
}

test('translates a saved entry into the other languages, keeping rows, and only empty fields the second time', async ({ page, request }, testInfo) => {
  expect((await request.get('/api/v1/translate')).status()).toBe(401)
  await signIn(page, testInfo.project.name)
  const api = page.request

  expect(await (await api.get('/api/v1/translate')).json()).toEqual({ enabled: true, provider: 'openai', model: 'e2e-mock' })

  // A person off the team strip, so no other test sees them
  const slug = `e2e-translate-${testInfo.project.name}-${Date.now()}`
  const made = await api.post('/api/v1/people?locale=ru', {
    data: {
      name: 'Анна Переводова',
      slug,
      role: 'Архитектор',
      onTeam: false,
      achievements: [{ date: '2025-05-01T00:00:00.000Z', title: 'Премия года', text: 'За лофт на Солянке' }],
    },
  })
  expect(made.ok(), await made.text()).toBeTruthy()
  const person = (await made.json()).doc as { id: number; achievements: { id: string }[] }
  // English already has its own name, which «only empty fields» must keep
  expect((await api.patch(`/api/v1/people/${person.id}?locale=en`, { data: { name: 'Anna Perevodova' } })).ok()).toBeTruthy()

  try {
    // Russian explicitly: the English link below leaves English as this user's content language
    await page.goto(`/admin/collections/people/${person.id}?locale=ru`)
    await page.locator('#translate-open').click()
    const drawer = page.getByTestId('translate-drawer')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText('e2e-mock')).toBeVisible()
    // Every other language is offered and ticked: English and Chinese, not Russian
    await expect(drawer.locator('input[name=translate-to]')).toHaveCount(2)
    await expect(drawer.locator('input[name=translate-to][value=en]')).toBeChecked()
    await expect(drawer.locator('input[name=translate-to][value=zh]')).toBeChecked()
    await expect(drawer.locator('input[name=translate-mode][value=empty]')).toBeChecked()

    await drawer.locator('#translate-start').click()
    const progress = drawer.getByTestId('translate-progress')
    await expect(progress).toHaveAttribute('data-status', 'done', { timeout: 30_000 })
    await expect(progress.locator('li[data-language=en]')).toHaveAttribute('data-status', 'done')
    await expect(progress.locator('li[data-language=zh]')).toHaveAttribute('data-status', 'done')

    const read = async (locale: string) =>
      (await (await api.get(`/api/v1/people/${person.id}?locale=${locale}&fallback-locale=none&depth=0`)).json()) as {
        name: string
        role: string
        achievements: { id: string; date: string; title: string; text: string }[]
      }
    const en = await read('en')
    expect(en.name).toBe('Anna Perevodova')
    expect(en.role).toBe('[EN] Архитектор')
    expect(en.achievements).toHaveLength(1)
    expect(en.achievements[0]).toMatchObject({ id: person.achievements[0].id, date: '2025-05-01T00:00:00.000Z', title: '[EN] Премия года', text: '[EN] За лофт на Солянке' })
    const zh = await read('zh')
    expect(zh.name).toBe('[ZH] Анна Переводова')
    expect(zh.achievements[0].title).toBe('[ZH] Премия года')
    // Russian is untouched
    const ru = await read('ru')
    expect(ru.role).toBe('Архитектор')
    expect(ru.achievements[0].title).toBe('Премия года')

    // Again, empty fields only: nothing left to fill
    await drawer.locator('#translate-start').click()
    await expect(progress.locator('li[data-language=en]')).toHaveAttribute('data-status', 'nothing', { timeout: 30_000 })

    // The button opens the English entry
    await drawer.getByRole('link', { name: /English|Английский|英语/ }).click()
    await expect(page).toHaveURL(/locale=en/)
    await expect(page.locator('#field-role')).toHaveValue('[EN] Архитектор')

    // Unsaved changes are not translated: save first
    await page.locator('#field-role').fill('Architect')
    await page.locator('#translate-open').click()
    await expect(drawer.locator('#translate-start')).toBeDisabled()
    await expect(drawer.getByText(/сначала сохраните запись|save the entry first|请先保存条目/)).toBeVisible()
  } finally {
    // Off the entry first: its open form would go on locking a deleted entry
    await page.goto('about:blank')
    await api.delete(`/api/v1/people/${person.id}`)
  }
})
