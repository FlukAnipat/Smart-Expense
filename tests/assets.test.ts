import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import hero from '../src/assets/hero.png'
import viteLogo from '../src/assets/vite.svg'
import typescriptLogo from '../src/assets/typescript.svg'

describe('Vite image imports', () => {
  it.each([
    ['hero.png', hero],
    ['vite.svg', viteLogo],
    ['typescript.svg', typescriptLogo],
  ])('resolves %s as a URL and keeps the source file present', (name, url) => {
    expect(typeof url).toBe('string')
    // Vite may inline small images instead of emitting a separate URL.
    expect(url.startsWith('data:image/') || url.includes(`/src/assets/${name}`)).toBe(true)
    // Ambient wildcard declarations alone must not hide a missing file.
    expect(existsSync(new URL(`../src/assets/${name}`, import.meta.url))).toBe(true)
  })
})
