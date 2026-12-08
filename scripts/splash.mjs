import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const folder = new URL('../public/splash/', import.meta.url)
await mkdir(folder, { recursive: true })
for (const [width, height] of [[750, 1334], [1170, 2532], [1179, 2556], [1290, 2796], [1284, 2778]]) {
  for (const mode of ['light', 'dark']) {
    const bg = mode === 'dark' ? '#171717' : '#f6f6f6'
    const fg = mode === 'dark' ? '#efefef' : '#242424'
    const muted = mode === 'dark' ? '#aaaaaa' : '#707070'
    const scale = width / 390
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 390 ${height / scale}">
      <rect width="390" height="${height / scale}" fill="${bg}"/>
      <g transform="translate(159,${height / scale / 2 - 80})">
        <rect width="72" height="72" rx="20" fill="${fg}"/>
        <path d="M19 27h35v26H19z M20 26l27-6v6" fill="none" stroke="${bg}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="42" y="35" width="17" height="12" rx="3" fill="${bg}"/>
      </g>
      <text x="195" y="${height / scale / 2 + 25}" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="600" fill="${fg}">smart expense</text>
      <text x="195" y="${height / scale / 2 + 52}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" fill="${muted}">A little clarity. Every day.</text>
    </svg>`
    await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL(`${width}x${height}-${mode}.png`, folder)))
  }
}
console.log('Generated portrait iPhone launch screens (light/dark)')
