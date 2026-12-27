import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strFromU8, unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }

test('portable releases include the current guide, material bank, checksums and notices', () => {
  const read = (name: string) => readFileSync('artifacts/' + name)
  const sha = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
  const sums = read('SHA256SUMS.txt').toString().trim().split('\n')
  expect([3, 5]).toContain(sums.length)
  for (const row of sums) {
    const [hash, name] = row.trim().split('  ')
    expect(sha(read(name))).toBe(hash)
    if (name.endsWith('.pdf')) expect(read(name).subarray(0, 5).toString()).toEqual('%PDF-')
  }
  const prefix = 'NCRE-Practice-v' + pkg.version
  const files = unzipSync(read(prefix + '-Offline.zip'))
  const name = 'NCRE-Practice.html'
  expect(sha(files[name])).toEqual(sha(read(name)))
  const html = strFromU8(files[name])
  expect(html).not.toContain('id="personal-pack"')
  const printable = Object.keys(files).filter((n) => n.startsWith('分套试卷/'))
  expect(printable).toHaveLength(22)
  for (const k of printable) {
    const s = strFromU8(files[k])
    expect(s).not.toMatch(/<script|file:\/\/\/|<iframe/i)
    expect(s.match(/<article /g)).toHaveLength(k.includes('二级') ? 46 : 122)
  }
  expect(
    Object.keys(files).filter(
      (n) => n.includes('个人题库') || n.includes('资料导航') || n.includes('个人版'),
    ),
  ).toHaveLength(0)
  expect(html).not.toMatch(/<(?:script|link|img)\b[^>]*(?:src|href)=["'](?:https?:)?\/\//i)
  expect(html).not.toContain('rel="manifest"')
  for (const dep of ['lucide-preact', 'zod', 'preact', 'fflate']) {
    expect(strFromU8(files['THIRD_PARTY_NOTICES.txt'])).toContain(dep)
  }
  const docs = unzipSync(read(prefix + '-WPS.zip'))
  const keys = Object.keys(docs)
  expect(keys.filter((k) => k.startsWith('分套试卷/'))).toHaveLength(16)
  for (const folder of ['实操素材', '参考文件']) {
    for (const ext of ['docx', 'xlsx', 'pptx']) {
      expect(keys.filter((k) => k.startsWith(folder + '/') && k.endsWith('.' + ext))).toHaveLength(6)
    }
  }
  expect(keys.filter((k) => k.startsWith('历年专题/实操素材/'))).toHaveLength(47)
  expect(keys.filter((k) => k.startsWith('历年专题/公式参考/'))).toHaveLength(16)
  for (const [label, total] of [
    ['二级WPS', 127],
    ['三级嵌入式', 158],
  ] as const) {
    const book = label + '-历年题解.html'
    const notes = strFromU8(files[book])
    expect(notes.match(/<article id=/g)).toHaveLength(total)
    expect(notes).not.toContain('<script')
    expect(sha(files[book])).toEqual(sha(read(book)))
    if (total === 127) expect(sha(docs['历年专题/' + book])).toEqual(sha(files[book]))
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
