import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import icon from '../public/icon.svg'
import appleIcon from '../public/apple-touch-icon.png'
import pwaIcon from '../public/pwa-192.png'

describe('Vite image imports', () => {
  it.each([
    ['icon.svg', icon],
    ['apple-touch-icon.png', appleIcon],
    ['pwa-192.png', pwaIcon],
  ])('resolves %s as a URL and keeps the source file present', (name, url) => {
    expect(typeof url).toBe('string')
    // Vite may inline small images instead of emitting a separate URL.
    expect(url.startsWith('data:image/') || url.endsWith(`/${name}`)).toBe(true)
    // Ambient wildcard declarations alone must not hide a missing file.
    expect(existsSync(new URL(`../public/${name}`, import.meta.url))).toBe(true)
  })
})
