import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* Browsers load everything from the site itself, except VK and Yandex (Ewan, 2026-12-22; CLAUDE.md → Rules). */
const src = path.resolve(__dirname, '../../src')
const files = (readdirSync(src, { recursive: true }) as string[])
  .filter((f) => /\.(tsx?|css)$/.test(f) && !f.startsWith('migrations'))
  .map((f) => ({ f, text: readFileSync(path.join(src, f), 'utf8') }))

const allowed = /^(?:[\w-]+\.)*(?:vk\.com|vk\.ru|yandex\.ru|yandex\.net)$/
// src="…", src={`…`}, script.src = '…', const src = '…', url(…), @import '…', import('…'), from '…'
const loads = /(?:\bsrc\s*=\s*\{?\s*|url\(\s*|@import\s+|\bimport\s*\(?\s*|\bfrom\s+)["'`]?(?:https?:)?\/\/([\w.-]+)/gi
const hosts = (text: string) => [...text.matchAll(loads)].map((m) => m[1])

describe('local resources', () => {
  it('finds external addresses that a browser would load', () => {
    expect(hosts(`s.src = 'https://a.com/x.js'; <img src="//b.com/x.png" />; @import url(https://c.com/x.css)`)).toEqual(['a.com', 'b.com', 'c.com'])
    expect(files.flatMap(({ text }) => hosts(text))).toEqual(expect.arrayContaining(['vk.com', 'yandex.ru']))
  })

  it('loads nothing from outside except VK and Yandex', () => {
    expect(files.flatMap(({ f, text }) => hosts(text).filter((h) => !allowed.test(h)).map((h) => `${f}: ${h}`))).toEqual([])
  })

  it('gives every json and code field its own component: Payload’s editor comes from a foreign CDN', () => {
    const bad: string[] = []
    const walk = (node: unknown, at: string) => {
      if (Array.isArray(node)) return node.forEach((n) => walk(n, at))
      if (!node || typeof node !== 'object') return
      const n = node as { type?: string; name?: string; admin?: { components?: { Field?: unknown } }; fields?: unknown; tabs?: unknown; blocks?: unknown }
      const here = n.name ? `${at}.${n.name}` : at
      if ((n.type === 'json' || n.type === 'code') && !n.admin?.components?.Field) bad.push(here)
      for (const k of [n.fields, n.tabs, n.blocks]) walk(k, here)
    }
    const configs = import.meta.glob<Record<string, unknown>>('../../src/{collections,globals}/*.ts', { eager: true })
    let seen = 0
    for (const mod of Object.values(configs))
      for (const c of Object.values(mod))
        if (c && typeof c === 'object' && 'slug' in c && 'fields' in c) {
          seen++
          walk(c, String(c.slug))
        }
    expect(seen).toBeGreaterThan(5)
    expect(bad).toEqual([])
  })
})
