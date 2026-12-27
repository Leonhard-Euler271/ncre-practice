import { createServer } from 'node:http'
import { existsSync, readFileSync, watch } from 'node:fs'
import { extname } from 'node:path'
import { buildApp } from './build.mjs'

const live = process.argv.includes('--watch')
if (live || !existsSync('dist/index.html')) await buildApp()
if (live) {
  let timer
  for (const folder of ['src', 'public', 'materials'])
    watch(folder, { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => buildApp().catch((e) => console.error(e)), 150)
    })
}
const port = Number(process.env.PORT ?? 4199)
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\/(?:ncre-practice\/)?/, '') || 'index.html'
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !/^[A-Za-z0-9-]+\.[a-z]+$/.test(name) ||
    !existsSync('dist/' + name)
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': mime[extname(name)] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  })
  res.end(readFileSync('dist/' + name))
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'))
