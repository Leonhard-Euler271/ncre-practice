// Optional print edition. HTML and the app work without a local browser installation.
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const base = fileURLToPath(new URL('../', import.meta.url))
const data = join(base, 'artifacts')
const version = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8')).version
const output = join(base, 'output', 'pdf')
mkdirSync(output, { recursive: true })
const channel =
  process.env.BROWSER_CHANNEL ||
  (existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'chrome' : undefined)
const browser = await chromium.launch({ channel })
try {
  const list = join(data, 'SHA256SUMS.txt')
  const sums = readFileSync(list, 'utf8')
    .trim()
    .split(/\r?\n/)
    .filter((s) => !s.endsWith('.pdf'))
  const style =
    "display:flex;align-items:center;justify-content:space-between;font:10px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif;color:#546982;margin:0 16mm;width:100%;"
  for (const [file, tag, sub] of [
    ['二级WPS', 'WPS', '二级 WPS Office 高级应用与设计'],
    ['三级嵌入式', 'Embedded', '三级 嵌入式系统开发技术'],
  ]) {
    const page = await browser.newPage({ locale: 'zh-CN' })
    await page.emulateMedia({ media: 'print' })
    await page.setContent(readFileSync(join(data, file + '-历年题解.html'), 'utf8'))
    await page.evaluate(() => document.fonts.ready)
    const name = 'NCRE-Practice-v' + version + '-' + tag + '.pdf'
    const content = await page.pdf({
      path: join(output, name),
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      outline: true,
      tagged: true,
      headerTemplate: `<div style="${style}padding-bottom:4px;border-bottom:1px solid #d2dfef"><span style="color:#2551b1;font-weight:700;letter-spacing:1px">NCRE   /   等考研习室</span><span>${sub}　·　历年题解</span></div>`,
      footerTemplate: `<div style="${style}padding-top:4px;border-top:1px solid #d2dfef"><span>v${version}　　来源对照与自编练习　　蓝色题号可打开原始资料</span><span><span class="pageNumber"></span>　/　<span class="totalPages"></span></span></div>`,
    })
    writeFileSync(join(data, name), content)
    sums.push(createHash('sha256').update(content).digest('hex') + '  ' + name)
    console.log(name, Math.round(content.byteLength / 1024) + ' KiB')
    await page.close()
  }
  writeFileSync(list, sums.join('\n') + '\n')
} finally {
  await browser.close()
}
