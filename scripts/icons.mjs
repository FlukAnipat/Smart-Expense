import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const icon = await readFile(new URL('../public/icon.svg', import.meta.url))
for (const [name, size] of [['pwa-192.png', 192], ['pwa-512.png', 512], ['pwa-maskable.png', 512], ['apple-touch-icon.png', 180]]) {
  await sharp(icon).resize(size, size).flatten({ background: '#176b52' }).png().toFile(fileURLToPath(new URL(`../public/${name}`, import.meta.url)))
}
console.log('Generated PWA and Apple touch icons')
