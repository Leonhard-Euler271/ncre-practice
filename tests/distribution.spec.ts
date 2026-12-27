import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strFromU8, unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }

test('portable releases include the current guide, material bank, checksums and notices', () => {
  const read = (name: string) => readFileSync('artifacts/' + name)
  const sha = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
  const sums = read('SHA256SUMS.txt').toString().trim().split('\n')
  expect(sums).toHaveLength(3)
  for (const row of sums) {
    const [hash, name] = row.trim().split('  ')
    expect(sha(read(name))).toBe(hash)
  }
  const prefix = 'NCRE-Practice-v' + pkg.version
  const files = unzipSync(read(prefix + '-Offline.zip'))
  const name = 'NCRE-Practice.html'
  expect(sha(files[name])).toEqual(sha(read(name)))
  const html = strFromU8(files[name])
  expect(html).not.toMatch(/<(?:script|link|img)\b[^>]*(?:src|href)=["'](?:https?:)?\/\//i)
  expect(html).not.toContain('rel="manifest"')
  for (const dep of ['lucide-preact', 'zod', 'preact', 'fflate']) {
    expect(strFromU8(files['THIRD_PARTY_NOTICES.txt'])).toContain(dep)
  }
  const docs = unzipSync(read(prefix + '-WPS.zip'))
  const keys = Object.keys(docs)
  for (const folder of ['实操素材', '参考文件']) {
    for (const ext of ['docx', 'xlsx', 'pptx']) {
      expect(keys.filter((k) => k.startsWith(folder + '/') && k.endsWith('.' + ext))).toHaveLength(6)
    }
  }
  const guide = readFileSync('docs/START.md', 'utf8').replace(/\r\n/g, '\n')
  for (const pack of [docs, files]) {
    expect(strFromU8(pack['使用说明.txt']).replace(/^\uFEFF/, '')).toBe(guide)
  }
})

test('web build resolves all icons and worker paths relative to the repository', () => {
  const sw = readFileSync('dist/sw.js', 'utf8')
  expect(sw).not.toContain('__FILES__')
  expect(sw).not.toContain('__VERSION__')
  const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'))
  expect(manifest.start_url).toBe('./')
  for (const item of manifest.icons) expect(readdirSync('dist')).toContain(item.src.slice(2))
  for (const file of readdirSync('public')) expect(sw).toContain('./' + file)
  expect(readFileSync('dist/index.html', 'utf8')).toContain('href="./manifest.webmanifest"')
})
