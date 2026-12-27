import { chromium } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
const channel =
  process.env.BROWSER_CHANNEL ||
  (existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'chrome' : undefined)
const browser = await chromium.launch({ channel })
try {
  const source = readFileSync('public/icon.svg', 'utf8')
  const page = await browser.newPage()
  for (const size of [192, 512]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + source)
    await page.screenshot({ path: 'public/icon-' + size + '.png', omitBackground: true })
  }
} finally {
  await browser.close()
}
