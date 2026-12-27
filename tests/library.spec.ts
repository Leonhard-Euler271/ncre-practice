import { test, expect, type Page } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { kit } from '../src/bank/library'
import { letters } from '../src/core/model'
const base = '/ncre-practice/#library/'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const offline = pathToFileURL(resolve('artifacts/NCRE-Practice.html')).href
const sample = {
  format: 'ncre-companion-1',
  items: [
    {
      subject: 'wps',
      kind: 'choice',
      topic: 'sheet',
      refs: [
        ['w400', 25, 12],
        ['w300', 17, 9],
      ],
      stem: '排序时希望保留首行，应该勾选什么？',
      options: ['数据包含标题', '不含标题', '合并工作表', '文本换行'],
      answer: 0,
      explain: '将列标题与参与排序的数据分开。',
      bookNote: '选中包含首行标题的数据区域。',
    },
    {
      subject: 'wps',
      kind: 'choice',
      topic: 'common',
      refs: [['w400', 26, 13]],
      stem: '缺少条件的一道练习',
      options: ['甲', '乙', '丙', '丁'],
      answer: 2,
      review: '缺少插图，暂缓判分。',
    },
  ],
  checks: [[14, 'xlsx', { f: [0, 2] }]],
  labs: [
    {
      n: 14,
      topic: 'sheet',
      intro: '表格操作测试',
      authored: true,
      steps: [
        [1, '在目标列写入公式。', '完成后检查结果。'],
        [3, '将公式向下填充一行。', '检查相对引用。'],
      ],
    },
  ],
}
test('local import, dual-number lookup, isolation from public progress, issue-only items and reload', async ({
  page,
}) => {
  const upload = async (file: unknown) =>
    page.getByLabel('导入题库 JSON').setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(file)),
    })
  await page.goto(base + 'wps-mine')
  await upload({ format: 'other' })
  await expect(page.locator('.local-tools [role=alert]')).toContainText('题库格式')
  const before = await page.evaluate(() => localStorage.getItem('ncre-room:v1'))
  await upload(sample)
  await expect(page.locator('.local-tools')).toContainText('本机题库已载入')
  await expect(page.locator('.local-tools')).toContainText('1 道待复核')
  await page.reload()
  await page.locator('.book-list button').filter({ hasText: 'WPS 300 题' }).click()
  await page.getByLabel('搜索本册').fill(' Ｐ０９ ')
  await expect(page.locator('.result-row')).toHaveCount(1)
  await page.locator('.result-row').first().click()
  await expect(page.locator('.origin-tag')).toContainText('第 25 题')
  await expect(page.locator('.origin-tag')).toContainText('第 17 题')
  await page.locator('.option').first().click()
  await btn(page, '检查答案').click()
  await page.locator('.book-notes summary').click()
  await expect(page.locator('.book-notes')).toContainText('包含首行标题')
  await page.reload()
  await expect(page.locator('.explanation')).toContainText('1 / 1')
  await page.locator('.session-bar .primary').click()
  await btn(page, '确认交卷').click()
  await btn(page, '返回题册').click()
  await expect(page.locator('.result-row')).toContainText('已掌握')
  await page.goto(base + 'wps-book-w400')
  await page.getByLabel('搜索本册').fill('26')
  await page.locator('.result-row').click()
  await expect(page.locator('.audit-list')).toContainText('缺少插图')
  await page.goto(base + 'wps-mine')
  await btn(page, '移除本机题库').click()
  await page.locator('dialog').getByRole('button', { name: '移除题库' }).click()
  await expect(page.locator('.import-entry')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('ncre-room:v1'))).toBe(before)
  expect(await page.evaluate(() => localStorage.getItem('ncre-room:companion-enabled'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('ncre-room:v1:companion-1'))).toContain('wps-400-m25')
  await page.goto(base + 'wps-mine')
  await upload(sample)
  await expect(page.locator('.book-list')).toBeVisible()
  await page.goto(base + 'wps-14-local')
  await page.locator('.kit-parts button').filter({ hasText: '表格操作' }).click()
  await page.locator('.local-check summary').click()
  await expect(page.locator('.local-check')).toContainText('xlsx')
  await expect(page.locator('.lab-step strong')).toHaveText(['01', '03'])
  await page.locator('.step-yes').first().click()
  await page.locator('.step-no').last().click()
  await btn(page, '检查答案').click()
  await expect(page.locator('.explanation')).toContainText('15 / 30')
  await expect(page.locator('.step-hint')).toHaveCount(2)
})
test('public offline shelf filters, print view, answer toggle, and practice modes work without a network', async ({
  page,
  context,
}) => {
  const remote: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url())
  })
  await page.goto(offline + '#library/wps')
  await expect(page.locator('.kit-cover')).toHaveCount(16)
  await page.getByLabel('查找套卷').fill('１６')
  await expect(page.locator('.kit-cover')).toHaveCount(1)
  await page.locator('.kit-cover').click()
  await expect(page.locator('.l-warning')).toContainText('文字补练')
  await expect(page.locator('.kit-parts button')).toHaveCount(5)
  const dl = page.waitForEvent('download')
  await btn(page, '下载打印卷').click()
  const printed = await dl
  expect(printed.suggestedFilename()).toContain('16')
  const other = await context.newPage()
  await other.setContent(await readFile(await printed.path(), 'utf8'))
  await expect(other.locator('.paper article')).toHaveCount(23)
  await expect(other.locator('.answers')).toBeHidden()
  await other.locator('#solutions').check()
  await expect(other.locator('.paper')).toBeHidden()
  await expect(other.locator('.answers')).toBeVisible()
  await other.locator('#both').check()
  await other.emulateMedia({ media: 'print' })
  await expect(other.locator('.paper')).toBeVisible()
  await expect(other.locator('.mode').first()).toBeHidden()
  await other.close()
  await btn(page, '计时模考').click()
  await btn(page, '开始计时').click()
  await expect(btn(page, '检查答案')).toHaveCount(0)
  await btn(page, '第 23 题').click()
  await expect(page.locator('.lab-files')).toBeVisible()
  await expect(page.locator('.step-hint')).toHaveCount(0)
  await page.locator('.session-bar .primary').click()
  await btn(page, '确认交卷').click()
  await expect(page.locator('.ring-score')).toHaveText('0 / 100')
  await btn(page, '返回套卷').click()
  await expect(page.locator('.l-lead')).toContainText('差旅')
  await page.goto(offline + '#library/embedded-6')
  await expect(page.locator('.kit-parts button')).toHaveCount(3)
  await btn(page, '整套练习').click()
  const first = kit('embedded', 6).items[0]
  if (first.kind !== 'choice') throw Error('Expected single choice')
  await page.locator('.option').nth(first.answer).click()
  await btn(page, '检查答案').click()
  await expect(page.locator('.answer-line')).toContainText(letters[first.answer])
  await btn(page, '第 61 题').click()
  await expect(page.locator('.fields input')).toHaveCount(20)
  expect(remote).toEqual([])
})
test('WPS comparison accepts two local documents, rejects non-Office material and clears stale results', async ({
  page,
}) => {
  await page.goto(base + 'wps-compare')
  const file = (x: string) => ({
    name: 'report.docx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync({ 'word/document.xml': strToU8('<w:document>' + x + '</w:document>') })),
  })
  const mine = page.getByLabel('选择我的作业', { exact: true })
  await page.getByLabel('选择参考文件', { exact: true }).setInputFiles(file('<w:tbl/><w:tbl/>'))
  await mine.setInputFiles(file('<w:tbl/>'))
  await expect(page.locator('tr.diff')).toContainText('表格')
  await mine.setInputFiles(file('<w:tbl/><w:tbl/>'))
  await expect(page.locator('.file-compare h3')).toContainText('0 项数量不同')
  await mine.setInputFiles({ ...file(''), name: 'notes.txt' })
  await expect(page.locator('[role=alert]')).toContainText('docx')
  await expect(page.locator('.l-compare-table')).toHaveCount(0)
})
test('small screens support switching courses and opening a paper without clipping', async ({ page }) => {
  for (const w of [320, 390, 820]) {
    await page.setViewportSize({ width: w, height: 820 })
    for (const view of ['wps', 'wps-compare', 'wps-16', 'embedded', 'embedded-4', 'embedded-mine']) {
      await page.goto(base + view)
      await page.locator('.l-room h1').first().waitFor()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
        .toBeLessThanOrEqual(0)
    }
  }
})
