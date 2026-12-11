// Writes a .webp (full size) and a .preview.webp (template cards) next to every .jpg/.png under
// public/images, skipping ones already up to date. Runs before `next build`; reference the .webp
// paths in code and content. The gallery swaps in .preview.webp on its own.
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.join(process.cwd(), 'public/images')
const VARIANTS = [
  { suffix: '.webp', maxSize: 2560, quality: 85 },
  { suffix: '.preview.webp', maxSize: 960, quality: 80 },
]

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else if (/\.(jpe?g|png)$/i.test(entry.name)) yield full
  }
}

for await (const src of walk(ROOT)) {
  const srcStat = await stat(src)
  for (const { suffix, maxSize, quality } of VARIANTS) {
    const out = src.replace(/\.[^.]+$/, suffix)
    const outStat = await stat(out).catch(() => null)
    if (outStat && outStat.mtimeMs >= srcStat.mtimeMs) continue

    await sharp(src)
      .rotate() // apply EXIF orientation; WebP output drops the tag
      .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
      .webp({ quality })
      .toFile(out)
    const after = await stat(out)
    console.log(`${path.relative(process.cwd(), out)}: ${Math.round(srcStat.size / 1024)} KB → ${Math.round(after.size / 1024)} KB`)
  }
}
