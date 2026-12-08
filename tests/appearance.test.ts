import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { DEFAULT_APPEARANCE, parseAppearance, resolveTheme } from '../src/lib/appearance'

describe('appearance preferences', () => {
  it.each([null, '', 'not-json', 'null', '42', '[]', '{"mode":"invalid","accent":"invalid"}'])('falls back safely for %s', raw => {
    expect(parseAppearance(raw)).toEqual(DEFAULT_APPEARANCE)
  })
  it('restores only supported modes and accents', () => {
    expect(parseAppearance('{"mode":"dark","accent":"violet","extra":"ignored"}')).toEqual({ mode: 'dark', accent: 'violet' })
    expect(parseAppearance('{"mode":"light","accent":"blue"}')).toEqual({ mode: 'light', accent: 'blue' })
  })
  it('follows system only when requested', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})
describe('pre-paint theme bootstrap', () => {
  const script = readFileSync('public/theme-init.js', 'utf8')
  function bootstrap(raw: string | null, dark: boolean, blocked = false) {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> }
    let meta = ''
    runInNewContext(script, {
      document: {
        documentElement: root,
        querySelector: () => ({ setAttribute: (_key: string, value: string) => { meta = value } }),
      },
      localStorage: { getItem: () => { if (blocked) throw new Error('Storage blocked'); return raw } },
      matchMedia: () => ({ matches: dark }),
    })
    return { root, meta }
  }
  it('applies saved dark mode and accent before React paints', () => {
    const { root, meta } = bootstrap('{"mode":"dark","accent":"blue"}', false)
    expect(root.dataset).toEqual({ theme: 'dark', accent: 'blue' })
    expect(root.style.colorScheme).toBe('dark')
    expect(meta).toBe('black-translucent')
  })
  it('agrees with provider parsing for invalid preferences', () => {
    const raw = '{"mode":"invalid","accent":"invalid"}'
    const { root } = bootstrap(raw, true)
    expect(root.dataset.theme).toBe(resolveTheme(parseAppearance(raw).mode, true))
    expect(root.dataset.accent).toBe(parseAppearance(raw).accent)
  })
  it('still opens when browser storage is blocked', () => {
    expect(bootstrap(null, true, true).root.dataset.theme).toBe('dark')
  })
})
