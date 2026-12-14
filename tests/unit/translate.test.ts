import http from 'node:http'
import type { AddressInfo } from 'node:net'

import type { Field } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Consents } from '@/collections/Consents'
import { Leads } from '@/collections/Leads'
import { Media } from '@/collections/Media'
import { People } from '@/collections/People'
import { Projects } from '@/collections/Projects'
import { Users } from '@/collections/Users'
import { withTranslateButton, withTranslateButtonGlobal } from '@/collections/translate'
import { PageTexts } from '@/globals/PageTexts'
import { SiteSettings } from '@/globals/SiteSettings'
import { Studio } from '@/globals/Studio'
import { checkSettings } from '@/lib/diagnostics'
import { secretValues } from '@/lib/logBuffer'
import { decodeBlock, encodeBlock, hasTranslatableFields, planTranslation } from '@/lib/translateFields'
import { buildMessages, chunkPieces, languageName, parseReply } from '@/lib/translatePrompt'
import { chat, forgetTokens, TranslateServiceError } from '@/lib/translateService'
import { GIGACHAT_DEFAULTS, translateSettings, type TranslateSettings } from '@/lib/translateSettings'

/** A pretend model: every text gets a language mark, tags kept */
const fake = (pieces: { key: string; text: string }[], mark = 'EN') => new Map(pieces.map((p) => [p.key, `[${mark}] ${p.text}`]))

const text = (t: string, format = 0) => ({ type: 'text', text: t, format, detail: 0, mode: 'normal', style: '', version: 1 })
const para = (...children: object[]) => ({ type: 'paragraph', children, direction: 'ltr', format: '', indent: 0, version: 1 })
const rich = (...children: object[]) => ({ root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 } })

describe('which entries get «Перевести»', () => {
  it('every collection and global with a localized text, and none without', () => {
    for (const c of [Projects, People, Media]) expect(hasTranslatableFields(c.fields), c.slug).toBe(true)
    for (const g of [Studio, PageTexts]) expect(hasTranslatableFields(g.fields), g.slug).toBe(true)
    for (const c of [Users, Leads, Consents]) expect(hasTranslatableFields(c.fields), c.slug).toBe(false)
    expect(hasTranslatableFields(SiteSettings.fields)).toBe(false)
  })

  it('adds the button beside the save button, keeping what was there', () => {
    const path = '/components/admin/translate/TranslateButton#TranslateButton'
    expect(withTranslateButton(People).admin?.components?.edit?.beforeDocumentControls).toEqual([path])
    expect(withTranslateButton(People).admin?.preview).toBe(People.admin?.preview)
    expect(withTranslateButton(Users)).toBe(Users)
    expect(withTranslateButtonGlobal(Studio).admin?.components?.elements?.beforeDocumentControls).toEqual([path])
    expect(withTranslateButtonGlobal(SiteSettings)).toBe(SiteSettings)
  })
})

describe('planTranslation', () => {
  const ru = {
    id: 7,
    name: 'Анна Петрова',
    slug: 'anna',
    role: 'Архитектор',
    quote: 'Свет — главный материал.',
    interests: null,
    portrait: 12,
    tags: [1, 2],
    achievements: [
      { id: 'a1', date: '2025-01-01', title: 'Премия', text: 'За лофт', image: 5, project: 3 },
      { id: 'a2', date: '2024-01-01', title: '10%', text: null, image: null, project: null },
    ],
  }
  // English as Payload reads it without falling back: only what was translated
  const en = { ...ru, name: 'Anna Petrova', role: null, quote: null, achievements: ru.achievements.map((a) => ({ ...a, title: null, text: null })) }

  it('collects the empty localized texts, with where they are', () => {
    const plan = planTranslation({ fields: People.fields, source: ru, target: en, mode: 'empty', to: 'en' })
    expect(plan.pieces.map((p) => [p.where, p.text])).toEqual([
      ['Main › Position', 'Архитектор'],
      ['Main › Quote', 'Свет — главный материал.'],
      ['Achievements › Event 1 › Event', 'Премия'],
      ['Achievements › Event 1 › Text', 'За лофт'],
    ])
  })

  it('saves only the fields it fills, keeping the rows, their ids, photos and links', () => {
    const plan = planTranslation({ fields: People.fields, source: ru, target: en, mode: 'empty', to: 'en' })
    const { data, written, missed } = plan.finish(fake(plan.pieces))
    expect(Object.keys(data).sort()).toEqual(['achievements', 'quote', 'role'])
    expect(data.role).toBe('[EN] Архитектор')
    expect(data.achievements).toEqual([
      { id: 'a1', date: '2025-01-01', title: '[EN] Премия', text: '[EN] За лофт', image: 5, project: 3 },
      { id: 'a2', date: '2024-01-01', title: null, text: null, image: null, project: null },
    ])
    expect([written, missed]).toEqual([4, 0])
  })

  it('replaces finished translations too when asked for all fields', () => {
    const plan = planTranslation({ fields: People.fields, source: ru, target: en, mode: 'all', to: 'en' })
    expect(plan.pieces.map((p) => p.text)).toContain('Анна Петрова')
    expect(plan.finish(fake(plan.pieces)).data.name).toBe('[EN] Анна Петрова')
  })

  it('leaves a field as it was when the answer missed it', () => {
    const plan = planTranslation({ fields: People.fields, source: ru, target: en, mode: 'empty', to: 'en' })
    const answers = fake(plan.pieces)
    answers.delete(plan.pieces.find((p) => p.text === 'Архитектор')!.key)
    const { data, missed } = plan.finish(answers)
    expect(data).not.toHaveProperty('role')
    expect(missed).toBe(1)
  })

  it('finds texts deep in a project: stage text and product names on photos', () => {
    const source = {
      title: 'Лофт',
      concept: { photos: [{ id: 'p1', image: 9, hotspots: [{ id: 'h1', label: 'Диван', partner: 4, x: 10, y: 20 }] }], text: 'Идея' },
    }
    const target = { title: 'Loft', concept: { photos: [{ id: 'p1', image: 9, hotspots: [{ id: 'h1', label: null, partner: 4, x: 10, y: 20 }] }], text: null } }
    const plan = planTranslation({ fields: Projects.fields, source, target, mode: 'empty', to: 'en' })
    expect(plan.pieces.map((p) => p.text)).toEqual(['Диван', 'Идея'])
    const { data } = plan.finish(fake(plan.pieces))
    expect(Object.keys(data)).toEqual(['concept'])
    expect(data.concept).toEqual({
      photos: [{ id: 'p1', image: 9, hotspots: [{ id: 'h1', label: '[EN] Диван', partner: 4, x: 10, y: 20 }] }],
      text: '[EN] Идея',
    })
  })

  it('leaves uploads alone, even localized ones, and a localized array', () => {
    const fields: Field[] = [
      { name: 'video', type: 'upload', relationTo: 'media', localized: true },
      { name: 'rows', type: 'array', localized: true, fields: [{ name: 'label', type: 'text' }] },
      { name: 'note', type: 'text', localized: true },
    ]
    const plan = planTranslation({ fields, source: { video: 1, rows: [{ id: 'r', label: 'Строка' }], note: 'Заметка' }, target: {}, mode: 'all', to: 'en' })
    expect(plan.pieces.map((p) => p.text)).toEqual(['Заметка'])
    expect(plan.finish(fake(plan.pieces)).data).toEqual({ note: '[EN] Заметка' })
  })

  it('translates rich text paragraph by paragraph, keeping bold words and links on their words', () => {
    const source = {
      gt: rich(
        { type: 'heading', tag: 'h2', children: [text('Бонусы')], direction: 'ltr', format: '', indent: 0, version: 1 },
        para(text('Скидка '), text('10%', 1), text(' у партнёров '), { type: 'link', fields: { url: 'https://x.ru' }, children: [text('по ссылке')] }),
        { type: 'upload', relationTo: 'media', value: 3 },
        para(),
      ),
    }
    const plan = planTranslation({ fields: PageTexts.fields, source, target: { gt: null }, mode: 'empty', to: 'en' })
    expect(plan.pieces.map((p) => [p.where, p.text])).toEqual([
      ['Partners › Get-Together bonus scheme (paragraph 1)', 'Бонусы'],
      ['Partners › Get-Together bonus scheme (paragraph 2)', '<x1>Скидка </x1><x2>10%</x2><x3> у партнёров </x3><x4>по ссылке</x4>'],
    ])
    const answers = new Map([
      ['1', 'Bonuses'],
      ['2', '<x1>A</x1><x2>10%</x2><x3>discount at partners</x3><x4>via the link</x4>'],
    ])
    const { data } = plan.finish(answers)
    const root = (data.gt as ReturnType<typeof rich>).root
    expect(root.children[0]).toMatchObject({ type: 'heading', tag: 'h2', children: [{ text: 'Bonuses' }] })
    expect(root.children[1]).toMatchObject({
      children: [{ text: 'A ', format: 0 }, { text: '10%', format: 1 }, { text: ' discount at partners ' }, { type: 'link', fields: { url: 'https://x.ru' }, children: [{ text: 'via the link' }] }],
    })
    expect(root.children[2]).toEqual({ type: 'upload', relationTo: 'media', value: 3 })
    // The source is not changed
    expect(source.gt.root.children[0]).toMatchObject({ children: [{ text: 'Бонусы' }] })
  })

  it('skips rich text the language already has, unless asked for all', () => {
    const source = { payment: rich(para(text('Оплата картой'))) }
    const target = { payment: rich(para(text('By card'))) }
    expect(planTranslation({ fields: PageTexts.fields, source, target, mode: 'empty', to: 'en' }).pieces).toEqual([])
    expect(planTranslation({ fields: PageTexts.fields, source, target, mode: 'all', to: 'en' }).pieces).toHaveLength(1)
  })

  it('reads the Studio global through its unnamed tabs', () => {
    const plan = planTranslation({
      fields: Studio.fields,
      source: { mission: 'Миссия', history: [{ id: 'h', year: 2010, title: 'Основание', text: null }], address: 'Москва' },
      target: { mission: null, history: [{ id: 'h', year: 2010, title: null, text: null }], address: 'Moscow' },
      mode: 'empty',
      to: 'zh',
    })
    expect(plan.pieces.map((p) => p.text)).toEqual(['Миссия', 'Основание'])
    expect(Object.keys(plan.finish(fake(plan.pieces, 'ZH')).data).sort()).toEqual(['history', 'mission'])
  })
})

describe('rich text blocks', () => {
  it('sends one formatted word as it is and several with tags', () => {
    expect(encodeBlock([text('Привет')]).text).toBe('Привет')
    expect(encodeBlock([text('Раз'), { type: 'linebreak' }, text('два', 1)]).text).toBe('<x1>Раз</x1>\n<x2>два</x2>')
  })

  it('keeps the spaces around formatted words, except in Chinese', () => {
    const leaves = () => [text('Скидка '), text('10%', 1)]
    const en = leaves()
    decodeBlock(en, '<x1>Discount</x1><x2>10%</x2>', true)
    expect(en.map((l) => l.text)).toEqual(['Discount ', '10%'])
    const zh = leaves()
    decodeBlock(zh, '<x1>折扣</x1><x2>10%</x2>', false)
    expect(zh.map((l) => l.text)).toEqual(['折扣', '10%'])
  })

  it('puts the whole text in the first leaf when the tags came back broken', () => {
    const leaves = [text('Раз '), text('два', 1)]
    decodeBlock(leaves, 'One <x1>two', true)
    expect(leaves.map((l) => l.text)).toEqual(['One two', ''])
  })
})

describe('the prompt', () => {
  it('names languages from their codes, so a new language needs nothing', () => {
    expect(languageName('en')).toBe('English')
    expect(languageName('zh')).toBe('Simplified Chinese')
    expect(languageName('de')).toBe('German')
    expect(languageName('ru')).toBe('Russian')
  })

  it('batches texts by size, a long one alone', () => {
    const p = (key: string, n: number) => ({ key, where: '', text: 'x'.repeat(n) })
    expect(chunkPieces([p('1', 10), p('2', 10), p('3', 50), p('4', 10)], 30).map((c) => c.map((x) => x.key))).toEqual([['1', '2'], ['3'], ['4']])
  })

  it('carries the languages, page, note and each text with where it is', () => {
    const [system, user] = buildMessages({ from: 'ru', to: 'zh', pieces: [{ key: '1', where: 'Main › Title', text: 'Лофт' }], document: 'Project «Лофт»', hint: 'на «вы»' })
    expect(system.content).toContain('from Russian into Simplified Chinese')
    expect(user.content).toContain('Target language: Simplified Chinese (zh)')
    expect(user.content).toContain('Page: Project «Лофт»')
    expect(user.content).toContain("Editor's note for this translation: на «вы»")
    expect(user.content).toContain('"where": "Main › Title"')
  })

  it('reads answers in fences, with raw line breaks, or in the shape they were asked in', () => {
    expect([...parseReply('```json\n{"1": "One", "2": "Two"}\n```', ['1', '2'])]).toEqual([['1', 'One'], ['2', 'Two']])
    expect(parseReply('Here: {"1": "Line one\nline two"}', ['1']).get('1')).toBe('Line one\nline two')
    expect(parseReply('{"1": {"where": "x", "text": "One"}}', ['1']).get('1')).toBe('One')
    expect([...parseReply('{"1": "One", "9": "Extra", "2": ""}', ['1', '2']).keys()]).toEqual(['1'])
    expect(() => parseReply('Извините, не могу.', ['1'])).toThrow()
  })
})

/** Settings as the process would have them */
const envOf = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv

describe('translateSettings', () => {
  it('is off until a key is set, then GigaChat with its defaults', () => {
    expect(translateSettings(envOf({}))).toEqual({ problem: 'translateOff' })
    expect(translateSettings(envOf({ TRANSLATE_API_KEY: ' abc ' }))).toEqual({
      settings: { provider: 'gigachat', apiKey: 'abc', ...GIGACHAT_DEFAULTS },
    })
  })

  it('takes another OpenAI-compatible service, which needs its address and model', () => {
    const env = (more: Record<string, string>) => envOf({ TRANSLATE_PROVIDER: 'openai', ...more })
    expect(translateSettings(env({}))).toEqual({ problem: 'translateOff' })
    expect(translateSettings(env({ TRANSLATE_API_KEY: 'k' }))).toEqual({ problem: 'translateUrlMissing' })
    expect(translateSettings(env({ TRANSLATE_API_URL: 'localhost:11434' }))).toEqual({ problem: 'translateUrlInvalid' })
    expect(translateSettings(env({ TRANSLATE_API_URL: 'http://localhost:11434/v1/' }))).toEqual({ problem: 'translateModelMissing' })
    expect(translateSettings(env({ TRANSLATE_API_URL: 'http://localhost:11434/v1/', TRANSLATE_MODEL: 'qwen3' }))).toMatchObject({
      settings: { provider: 'openai', apiKey: '', apiUrl: 'http://localhost:11434/v1', model: 'qwen3' },
    })
    expect(translateSettings(envOf({ TRANSLATE_PROVIDER: 'deepl', TRANSLATE_API_KEY: 'k' }))).toEqual({ problem: 'translateProviderInvalid' })
  })

  it('shows on «Диагностика», the key hidden there and in the log', () => {
    const rows = (env: Record<string, string>) => checkSettings(envOf(env)).filter((r) => r.id.startsWith('TRANSLATE_'))
    expect(rows({})).toEqual([{ id: 'TRANSLATE_API_KEY', status: 'info', key: 'translateOff' }])
    const on = rows({ TRANSLATE_API_KEY: 'secret-key-123' })
    expect(on[0]).toEqual({ id: 'TRANSLATE_API_KEY', status: 'ok', key: 'secretOk', vars: { length: 14 } })
    expect(on.map((r) => [r.id, r.key])).toContainEqual(['TRANSLATE_MODEL', 'defaultUsed'])
    expect(JSON.stringify(on)).not.toContain('secret-key-123')
    expect(rows({ TRANSLATE_PROVIDER: 'openai', TRANSLATE_API_KEY: 'k' }).at(-1)).toMatchObject({ id: 'TRANSLATE_API_URL', status: 'warn', key: 'translateUrlMissing' })
    expect(secretValues(envOf({ TRANSLATE_API_KEY: 'secret-key-123' }))).toContain('secret-key-123')
  })
})

describe('the translation services', () => {
  type Seen = { path: string; headers: http.IncomingHttpHeaders; body: string }
  const seen: Seen[] = []
  let answers: ((req: Seen) => { status: number; body: unknown })[] = []
  let server: http.Server
  let base = ''

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        const got = { path: req.url ?? '', headers: req.headers, body }
        seen.push(got)
        const answer = answers.shift()?.(got) ?? { status: 500, body: { message: 'no answer planned' } }
        res.writeHead(answer.status, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(answer.body))
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())))

  const reply = (content: string) => () => ({ status: 200, body: { choices: [{ message: { role: 'assistant', content } }] } })
  const messages = [{ role: 'user' as const, content: 'hi' }]

  it('calls an OpenAI-compatible API with its key and model, retrying when busy', async () => {
    seen.length = 0
    answers = [() => ({ status: 429, body: { error: { message: 'slow down' } } }), reply('{"1":"One"}')]
    const s: TranslateSettings = { provider: 'openai', apiKey: 'k1', apiUrl: `${base}/v1`, model: 'm1', authUrl: '', scope: '' }
    expect(await chat(s, messages, { retryDelaysMs: [1, 1] })).toBe('{"1":"One"}')
    expect(seen).toHaveLength(2)
    expect(seen[1].path).toBe('/v1/chat/completions')
    expect(seen[1].headers.authorization).toBe('Bearer k1')
    expect(JSON.parse(seen[1].body)).toMatchObject({ model: 'm1', messages })
  })

  it('names the cause when a service refuses', async () => {
    const s: TranslateSettings = { provider: 'openai', apiKey: '', apiUrl: `${base}/v1`, model: 'm', authUrl: '', scope: '' }
    answers = [() => ({ status: 401, body: { error: { message: 'bad key' } } })]
    await expect(chat(s, messages)).rejects.toMatchObject({ key: 'auth', vars: { detail: 'bad key' } })
    answers = [() => ({ status: 402, body: {} })]
    await expect(chat(s, messages)).rejects.toMatchObject({ key: 'quota' })
    const closed: TranslateSettings = { ...s, apiUrl: 'http://127.0.0.1:9/v1' }
    const error = await chat(closed, messages, { retryDelaysMs: [] }).catch((e) => e)
    expect(error).toBeInstanceOf(TranslateServiceError)
    expect(error.key).toBe('network')
  })

  it('exchanges the GigaChat key for a token once, and again when it is refused', async () => {
    forgetTokens()
    seen.length = 0
    const token = (t: string) => () => ({ status: 200, body: { access_token: t, expires_at: Date.now() + 30 * 60_000 } })
    answers = [token('t1'), reply('A'), reply('B'), () => ({ status: 401, body: {} }), token('t2'), reply('C')]
    const s: TranslateSettings = { provider: 'gigachat', apiKey: 'S0VZ', apiUrl: `${base}/api/v1`, model: 'GigaChat-2-Max', authUrl: `${base}/oauth`, scope: 'GIGACHAT_API_PERS' }
    expect([await chat(s, messages), await chat(s, messages), await chat(s, messages)]).toEqual(['A', 'B', 'C'])
    expect(seen.map((x) => x.path)).toEqual(['/oauth', '/api/v1/chat/completions', '/api/v1/chat/completions', '/api/v1/chat/completions', '/oauth', '/api/v1/chat/completions'])
    expect(seen[0].headers.authorization).toBe('Basic S0VZ')
    expect(seen[0].headers.rquid).toMatch(/^[0-9a-f-]{36}$/)
    expect(seen[0].body).toBe('scope=GIGACHAT_API_PERS')
    expect(seen[1].headers.authorization).toBe('Bearer t1')
    expect(seen[5].headers.authorization).toBe('Bearer t2')
  })

  it('says the GigaChat key is wrong when the token is refused', async () => {
    forgetTokens()
    answers = [() => ({ status: 401, body: { message: "Can't decode 'Authorization' header" } })]
    const s: TranslateSettings = { provider: 'gigachat', apiKey: 'bad', apiUrl: `${base}/api/v1`, model: 'm', authUrl: `${base}/oauth`, scope: 'GIGACHAT_API_PERS' }
    await expect(chat(s, messages)).rejects.toMatchObject({ key: 'auth', vars: { detail: "Can't decode 'Authorization' header" } })
  })
})
