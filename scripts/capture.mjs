import { chromium } from '@playwright/test'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const channel =
  process.env.BROWSER_CHANNEL ||
  (existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'chrome' : undefined)
const path = pathToFileURL(resolve('artifacts/NCRE-Practice.html')).href
const browser = await chromium.launch({ channel })
const page = await browser.newPage({
  viewport: { width: 1440, height: 970 },
  locale: 'zh-CN',
  deviceScaleFactor: process.argv.includes('--small') ? 0.6 : 1,
})
page.on('pageerror', (e) => console.error(e))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text())
})
const out = 'artifacts/' + (process.argv.includes('--small') ? 'thumbs' : 'previews')
mkdirSync(out, { recursive: true })
async function grab(name, fullPage = true) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: out + '/' + name + '.png', fullPage, animations: 'disabled' })
}
try {
  await page.goto(path)
  await grab('home')
  if (process.argv.includes('--home')) process.exitCode = 0
  else {
    await page.goto(path + '#library/wps')
    await page.locator('.kit-cover').first().waitFor()
    await grab('library', false)
    await page.goto(path + '#archive')
    await page.locator('.a-collection').first().waitFor()
    await grab('archive', false)
    await page.goto(path + '#archive/101')
    await page.locator('.a-sheet button[type=submit]').click()
    await grab('source', false)
    await page.setViewportSize({ width: 390, height: 844 })
    await grab('source-mobile', false)
    await page.setViewportSize({ width: 1440, height: 970 })
    await page.goto(path + '#home')
    await page.getByText('开始今日练习', { exact: true }).click()
    await page.locator('.q-stem').waitFor()
    await page.locator('.option').first().click()
    await page.getByRole('button', { name: '检查答案' }).click()
    await grab('practice')
    await page.getByText('保存退出', { exact: true }).click()
    await page.getByRole('button', { name: '三级 嵌入式' }).click()
    await page.getByRole('heading', { name: '嵌入式系统开发技术' }).waitFor()
    await grab('embedded')
    await page.locator('a[href="#tools"]').click()
    await page.getByRole('button', { name: '单步执行' }).click()
    await grab('arm')
    await page.getByRole('button', { name: '二级 WPS' }).click()
    await page.locator('.spreadsheet').waitFor()
    await grab('formula')
    await page.getByRole('button', { name: '切换明暗主题' }).click()
    await page.locator('a[href="#study"]').click()
    await page.getByRole('heading', { name: '考纲专题' }).waitFor()
    await grab('study-dark')
    await page.getByRole('button', { name: '切换明暗主题' }).click()
    await page.locator('a[href="#home"]').click()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.hero').waitFor()
    await grab('mobile')
    await page.setViewportSize({ width: 1440, height: 960 })
    await page.goto(path + '#papers')
    await page.getByRole('button', { name: '不限时练习' }).first().click()
    await page.getByRole('button', { name: '替换并开始' }).click()
    await page.getByRole('button', { name: '第 22 题', exact: true }).click()
    await page.getByLabel('选择已完成的文件').setInputFiles('materials/01/example.xlsx')
    await page.locator('.check-result').waitFor()
    await page.getByRole('button', { name: '操作提示' }).first().click()
    await grab('wps', false)
    await page.locator('.back').click()
    await page.getByRole('button', { name: '三级 嵌入式' }).click()
    await page.locator('nav a[href="#papers"]').click()
    await page.getByRole('button', { name: '不限时练习' }).last().click()
    await page.getByRole('button', { name: '第 61 题', exact: true }).click()
    await page.locator('.case-program').waitFor()
    await page.locator('.field-row input').first().fill('8')
    await page.locator('.field-row input').nth(1).fill('4')
    await page.locator('.field-row input').nth(2).fill('volatile')
    await grab('case', false)
  }
} finally {
  await browser.close()
}
