import { build } from 'esbuild'
import { tsImport } from 'tsx/esm/api'
const { publicSheets } = await tsImport('../src/core/print-kit.ts', import.meta.url)
const { guideHTML, fileMap } = await tsImport('../src/core/handbook.ts', import.meta.url)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { createHash } from 'node:crypto'

const base = fileURLToPath(new URL('../', import.meta.url))
const text = (p) => readFileSync(join(base, p), 'utf8')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const fixed = { mtime: new Date(2026, 0, 1, 0, 0), level: 9 }
const safe = (s) => s.replace(/<\/script/gi, '<\\/script')
const meta = JSON.parse(text('package.json'))
const write = (dest, value) => writeFileSync(join(base, dest), value)

// OOXML packs share styles, layouts and other ZIP entries. Store each distinct entry once.
function pack() {
  const table = {},
    index = {},
    files = {},
    starter = {},
    examples = {}
  function addFile(name, data) {
    const parts = unzipSync(data)
    index[name] = {}
    for (const [path, bytes] of Object.entries(parts)) {
      const digest = hash(bytes)
      const key = (table[digest] ??= String(Object.keys(table).length))
      files[key] = bytes
      index[name][path] = key
    }
  }
  const archive = {},
    payload = unzipSync(readFileSync(join(base, 'materials/archive.zip')))
  for (const { path, name } of fileMap) {
    if (!payload[path] || archive[name]) throw Error('Missing or repeated starter ' + path)
    addFile('archive/' + path, payload[path])
    archive[name] = payload[path]
  }
  if (Object.keys(archive).length !== Object.keys(payload).length)
    throw Error('Archive material count does not match')
  const projects = JSON.parse(text('src/bank/projects.json'))
  for (const [i, p] of projects.entries())
    for (const ext of ['docx', 'xlsx', 'pptx'])
      for (const version of ['start', 'example']) {
        const id = String(i + 1).padStart(2, '0')
        const name = id + '/' + version + '.' + ext
        const data = readFileSync(join(base, 'materials', name))
        const target = version === 'start' ? starter : examples
        target[id + '-' + p.name + '-' + { docx: '文档', xlsx: '数据', pptx: '演示' }[ext] + '.' + ext] = data
        addFile(name, data)
      }
  files['index.json'] = strToU8(JSON.stringify(index))
  return { packed: Buffer.from(zipSync(files, fixed)).toString('base64'), starter, examples, archive }
}
function licenses() {
  return (
    Object.keys(meta.dependencies)
      .map((pkg) => {
        const name = readdirSync(join(base, 'node_modules', pkg)).find((n) => /^licen[sc]e(?:\.|$)/i.test(n))
        if (!name) throw new Error('License missing: ' + pkg)
        return (
          pkg +
          ' ' +
          meta.dependencies[pkg] +
          '\n' +
          text('node_modules/' + pkg + '/' + name)
            .replace(/\r\n/g, '\n')
            .trim()
        )
      })
      .join('\n\n-----------------------------\n\n') + '\n'
  )
}

export async function buildApp() {
  const { outputFiles } = await build({
    absWorkingDir: base,
    entryPoints: ['src/main.tsx'],
    outdir: '.build',
    bundle: true,
    sourcemap: false,
    write: false,
    legalComments: 'none',
    format: 'iife',
    minify: true,
    charset: 'utf8',
    target: 'es2022',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const css = outputFiles.find((v) => v.path.endsWith('.css')).text
  const script = outputFiles.find((v) => v.path.endsWith('.js')).text
  const { packed, starter, examples, archive } = pack()
  const notices = licenses()
  const svg = text('public/icon.svg')
  const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>等考研习室 · 全国计算机等级考试</title>
<meta name="description" content="二级 WPS Office 与三级嵌入式学习平台。22 套专题训练、历年题解、官方样题对照、模拟考场和错题复习，支持个人题库与离线练习。">
<meta name="theme-color" content="#315ff0">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(svg)}">
<style>${css}</style>
</head><body><noscript>请启用 JavaScript 后再打开等考研习室。</noscript><div id="app"></div>
<script id="licenses" type="text/plain">${safe(notices)}</script>
<script id="materials" type="application/octet-stream">${packed}</script>
<script>${safe(script)}</script>
</body></html>`
  mkdirSync(join(base, 'dist'), { recursive: true })
  mkdirSync(join(base, 'artifacts'), { recursive: true })
  const online = html.replace(
    '</head>',
    '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"></head>',
  )
  write('dist/index.html', online)
  for (const file of readdirSync(join(base, 'public')))
    copyFileSync(join(base, 'public', file), join(base, 'dist', file))
  const staticFiles = readdirSync(join(base, 'public')).filter((p) => !p.startsWith('.'))
  const worker = text('scripts/sw.js')
  const version = hash(
    online + worker + staticFiles.map((n) => hash(readFileSync(join(base, 'public', n)))).join(''),
  ).slice(0, 16)
  write(
    'dist/sw.js',
    worker
      .replace('__VERSION__', version)
      .replace("'__FILES__'", JSON.stringify(['./', './index.html', ...staticFiles.map((p) => './' + p)])),
  )
  write('dist/.nojekyll', '')
  if (process.argv.includes('--pages')) {
    for (const file of ['index.html', 'sw.js', '.nojekyll', ...staticFiles]) {
      copyFileSync(join(base, 'dist', file), join(base, 'docs', file))
    }
    write('THIRD_PARTY_NOTICES.txt', notices)
    const { writeSources } = await import('./sources.mjs')
    writeSources(base)
  }
  const prefix = 'NCRE-Practice-v' + meta.version
  const htmlName = 'NCRE-Practice.html'
  write('artifacts/' + htmlName, html)
  const booklets = {}
  for (const [sub, title] of [
    ['wps', '二级WPS'],
    ['embedded', '三级嵌入式'],
  ]) {
    for (const sheet of publicSheets(sub)) booklets[sheet.path] = strToU8(sheet.html)
    const content = guideHTML(sub)
    const filename = title + '-历年题解.html'
    booklets[filename] = strToU8(content)
    write('artifacts/' + filename, content)
  }
  const guide = text('docs/START.md').replace(/\r\n/g, '\n')
  write(
    'artifacts/' + prefix + '-Offline.zip',
    zipSync(
      {
        [htmlName]: strToU8(html),
        ...booklets,
        '使用说明.txt': strToU8('\uFEFF' + guide),
        'THIRD_PARTY_NOTICES.txt': strToU8(notices),
      },
      fixed,
    ),
  )
  write(
    'artifacts/' + prefix + '-WPS.zip',
    zipSync(
      {
        ...Object.fromEntries(Object.entries(archive).map(([n, v]) => ['历年专题/' + n, v])),
        ...Object.fromEntries(Object.entries(booklets).filter(([n]) => n.startsWith('分套试卷/二级WPS'))),
        '历年专题/二级WPS-历年题解.html': booklets['二级WPS-历年题解.html'],
        ...Object.fromEntries(Object.entries(starter).map(([n, v]) => ['实操素材/' + n, v])),
        ...Object.fromEntries(Object.entries(examples).map(([n, v]) => ['参考文件/' + n, v])),
        '使用说明.txt': strToU8('\uFEFF' + guide),
      },
      fixed,
    ),
  )
  const outputs = [htmlName, prefix + '-Offline.zip', prefix + '-WPS.zip']
  write(
    'artifacts/SHA256SUMS.txt',
    outputs.map((n) => hash(readFileSync(join(base, 'artifacts', n))) + '  ' + n).join('\n') + '\n',
  )
  console.log(
    `NCRE ${meta.version} · offline ${Math.round(Buffer.byteLength(html) / 1024)} KiB · ${Object.keys(starter).length + fileMap.filter((f) => f.path.includes('/start.')).length} starter files · ${version}`,
  )
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildApp()
