import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { bank, papers } from '../src/bank'
import { storageKey, type AppData } from '../src/core/state'
import { letters, type Choice, type Written } from '../src/core/model'

const offline = pathToFileURL(resolve('artifacts/NCRE-Practice.html')).href
const data = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as AppData, storageKey)
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const nav = (page: Page, hash: string) => page.locator('nav a[href="#' + hash + '"]').click()
async function submit(page: Page) {
  await page.locator('.session-bar .primary').click()
  await btn(page, '确认交卷').click()
  await page.locator('.ring-score').waitFor()
}
async function download(page: Page, label: string) {
  const pending = page.waitForEvent('download')
  await btn(page, label).click()
  const file = await pending
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}

test('offline study → autosave → wrong answer → note/export → retry → restore a backup', async ({ page }) => {
  const requested: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requested.push(r.url())
  })
  await page.goto(offline)
  await btn(page, '开始今日练习').click()
  await expect(page.locator('.option')).toHaveCount(4)
  const active = (await data(page)).courses.wps.current!
  expect(active.ids.length).toBe(10)
  const q = bank.get(active.ids[0]) as Choice
  const answer = letters[q.answer]
  const bad = letters[(q.answer + 1) % 4]
  await page.keyboard.press(bad)
  await expect(page.locator('.option.selected .letter')).toHaveText(bad)
  await btn(page, '标记').click()
  await btn(page, '收藏题目').click()
  await btn(page, '切换笔记').click()
  const note = '=3+4\n错因检索 "A,B"'
  await page.getByLabel('我的笔记').fill(note)
  await btn(page, '检查答案').click()
  await expect(page.locator('.option.incorrect')).toHaveCount(1)
  await expect(page.locator('.option.correct .letter')).toHaveText(answer)
  await btn(page, '下一题').click()
  await page.reload()
  await expect(page.locator('.q-stem')).toHaveText(bank.get(active.ids[1])!.stem)
  await btn(page, '保存退出').click()
  await btn(page, '三级 嵌入式').click()
  await expect(btn(page, '开始今日练习')).toBeVisible()
  await btn(page, '二级 WPS').click()
  await btn(page, '继续练习').click()
  await btn(page, '上一题').click()
  await expect(btn(page, '已标记')).toBeVisible()
  await expect(btn(page, '取消收藏')).toBeVisible()
  await expect(page.locator('.option').first()).toBeDisabled()
  await submit(page)
  await expect(page.locator('.ring-score')).toHaveText('0 / 10')
  await expect(page.locator('.next-lesson')).toContainText('失分最多（1 分）')
  await btn(page, '查看第 1 题').click()
  await expect(page.locator('.q-stem')).toHaveText(q.stem)
  await nav(page, 'review')
  await expect(page.locator('.row-summary')).toHaveCount(1)
  await page.getByLabel('搜索题目').fill('错因检索')
  await expect(page.locator('.row-summary')).toHaveCount(1)
  for (const format of ['CSV', 'Markdown']) {
    await btn(page, '导出').click()
    const file = await download(page, '导出 ' + format)
    expect(file.bytes.toString('utf8')).toContain('错因检索')
    if (format === 'CSV') expect(file.bytes.toString('utf8')).toContain("'=3+4")
  }
  await btn(page, '设置与备份').click()
  const backup = await download(page, '导出备份')
  expect(JSON.parse(backup.bytes.toString('utf8')).courses.wps.notes[q.id]).toBe(note)
  await btn(page, '关闭').click()
  await btn(page, '重练 1 题').click()
  await page.locator('.option').nth(q.answer).click()
  await btn(page, '检查答案').click()
  await submit(page)
  await nav(page, 'review')
  await expect(page.getByText('当前没有错题', { exact: true })).toBeVisible()
  await btn(page, '设置与备份').click()
  const input = page.getByLabel('选择备份文件')
  await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.locator('dialog [role=alert]')).toContainText('原记录未变更')
  expect((await data(page)).courses.wps.history).toHaveLength(2)
  await input.setInputFiles({ name: backup.name, mimeType: 'application/json', buffer: backup.bytes })
  await btn(page, '确认覆盖并恢复').click()
  await expect(page.locator('.hero')).toBeVisible()
  expect((await data(page)).courses.wps.history).toHaveLength(1)
  await nav(page, 'review')
  await page.locator('.row-summary').click()
  await expect(page.getByLabel('我的笔记')).toHaveValue(note)
  expect(requested).toEqual([])
})

test('timed embedded exam, answer card, partial credit, reload, exact timeout and report filters', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-11-21T08:00:00Z') })
  await page.goto(offline)
  await btn(page, '三级 嵌入式').click()
  await nav(page, 'papers')
  await btn(page, '开始模考').first().click()
  await btn(page, '开始计时').click()
  await expect(page.locator('.timer')).toContainText('剩余')
  const qs = papers.embedded[0].items
  await page
    .locator('.option')
    .nth((qs[0] as Choice).answer)
    .click()
  await expect(btn(page, '检查答案')).toHaveCount(0)
  await expect(btn(page, '切换笔记')).toHaveCount(0)
  await btn(page, '标记').click()
  await btn(page, '第 41 题').click()
  const first = qs[40] as Written
  await page.locator('.field-row input').first().fill(first.fields[0].answers[0])
  await btn(page, '保存退出').click()
  await nav(page, 'review')
  await expect(page.getByText('本场模考正在进行', { exact: true })).toBeVisible()
  await btn(page, '回到考场').click()
  await btn(page, '第 61 题').click()
  const last = qs[60] as Written
  const inputs = page.locator('.field-row input')
  await inputs.last().fill(last.fields[19].answers[0])
  await page.reload()
  await expect(inputs.last()).toHaveValue(last.fields[19].answers[0])
  await expect(page.locator('.solution')).toHaveCount(0)
  await page.clock.fastForward(7202000)
  await expect(page.getByText(/时间到自动交卷 · 用时 02:00:00/)).toBeVisible()
  await expect(page.locator('.ring-score')).toHaveText('3 / 100')
  await btn(page, '标记 1').click()
  await expect(page.locator('.q-stem')).toHaveText(qs[0].stem)
  await btn(page, '未答 58').click()
  await expect(page.locator('.q-stem')).toHaveText(qs[1].stem)
  await btn(page, '第 61 题').click()
  await expect(page.locator('.solution')).toHaveCount(20)
  const course = (await data(page)).courses.embedded
  expect(course.current).toBeNull()
  expect(Object.keys(course.progress)).toHaveLength(61)
  await page.reload()
  await expect(page.locator('.ring-score')).toHaveText('3 / 100')
  expect((await data(page)).courses.embedded.history).toHaveLength(1)
})

test('WPS · local starter download, manual checks and reinspection do not silently change a score', async ({
  page,
}) => {
  await page.goto(offline + '#papers')
  const all = await download(page, '全部实操素材')
  expect(Object.keys(unzipSync(all.bytes))).toHaveLength(18)
  await btn(page, '不限时练习').first().click()
  await btn(page, '第 22 题').click()
  const starter = await download(page, '下载素材')
  const entries = unzipSync(starter.bytes)
  const original = unzipSync(await readFile('materials/01/start.xlsx'))
  expect(Object.keys(entries).sort()).toEqual(Object.keys(original).sort())
  for (const [name, part] of Object.entries(original)) expect(Buffer.compare(entries[name], part)).toBe(0)
  const file = page.getByLabel('选择已完成的文件')
  await file.setInputFiles('materials/01/start.docx')
  await expect(page.getByRole('alert')).toContainText('扩展名')
  await file.setInputFiles('materials/02/example.xlsx')
  await expect(page.getByRole('alert')).toContainText('本题不符')
  await file.setInputFiles('materials/01/example.xlsx')
  await expect(page.locator('.check-result')).toContainText('7/7')
  await btn(page, '检查答案').click()
  await expect(page.locator('dialog')).toContainText('1 项未核对')
  await btn(page, '取消').click()
  await btn(page, '已达成').last().click()
  await btn(page, '检查答案').click()
  await expect(page.locator('.explanation')).toContainText('30 / 30')
  await file.setInputFiles('materials/01/start.xlsx')
  await expect(page.locator('.check-result')).toContainText('0/7')
  await expect(page.locator('.explanation')).toContainText('30 / 30')
  await expect(page.locator('.lab-results')).toContainText('2400.74')
  await page.getByText('举一反三 · 数据透视表', { exact: true }).click()
  await page.getByText('参考步骤与结果', { exact: true }).click()
  await expect(page.getByText(/印刷 1011.84/)).toBeVisible()
  const example = await download(page, '参考文件')
  expect(example.name).toContain('参考-')
  await submit(page)
  await expect(page.locator('.ring-score')).toHaveText('30 / 100')
  const course = (await data(page)).courses.wps
  expect(Object.keys(course.progress)).toHaveLength(1)
  expect(JSON.stringify(course).length).toBeLessThan(3000)
})

test('mobile · reach last case field, recall the prompt, cancel locking, and inspect a partial answer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 755 })
  await page.goto(offline + '#papers')
  await btn(page, '三级 嵌入式').click()
  await btn(page, '不限时练习').last().click()
  await page.locator('.q-toolbar .mobile-nav').click()
  await page.locator('dialog').getByRole('button', { name: '第 61 题', exact: true }).click()
  const item = papers.embedded[5].items.at(-1) as Written
  const last = page.locator('.field-row input').last()
  await last.fill(item.fields[19].answers[0])
  await btn(page, '查看题设').click()
  await expect(page.locator('dialog .case-data')).toHaveText(item.code!)
  await page
    .locator('dialog')
    .getByRole('button', { name: /定位第 3 空$/ })
    .click()
  await expect(page.locator('.field-row input').nth(2)).toBeFocused()
  await expect(page.locator('dialog')).toHaveCount(0)
  await btn(page, '检查答案').click()
  await expect(page.locator('dialog')).toContainText('19 空未作答')
  await btn(page, '取消').click()
  await expect(last).toBeEditable()
  await btn(page, '检查答案').click()
  await btn(page, '仍然检查').click()
  await expect(page.locator('.explanation')).toContainText('1 / 20')
  await expect(last).not.toBeEditable()
})

test('all six interactive experiments respond to parameter changes', async ({ page }) => {
  await page.goto(offline + '#tools')
  const result = page.locator('.tool-readout')
  await btn(page, 'C3').dragTo(btn(page, 'F6'))
  await expect(result).toHaveText('=$A5*E$1')
  await btn(page, '条件统计').click()
  await page.getByLabel('最低金额').focus()
  await page.keyboard.press('End')
  await expect(page.getByLabel('最低金额')).toHaveValue('1500')
  await btn(page, '页面排版').click()
  await btn(page, '下一页分节符').click()
  for (const cb of await page.getByRole('checkbox').all()) await cb.check()
  await btn(page, '三级 嵌入式').click()
  await btn(page, '累加循环').click()
  await btn(page, '运行到底').click()
  await expect(page.getByText('已执行 17 步')).toBeVisible()
  await btn(page, 'GPIO 位操作').click()
  await btn(page, '置 1').click()
  await expect(btn(page, 'bit 4')).toHaveAttribute('aria-pressed', 'true')
  await btn(page, '通信与定时器').click()
  await expect(result.first()).toContainText('250000 Hz')
  await page.getByLabel('预分频字段 PRE').fill('24')
  await expect(result.first()).toContainText('500000 Hz')
  await page.getByLabel('发送帧数').fill('1152')
  await expect(result.last()).toContainText('100 ms')
})

test('Pages subpath · network loss after installation, cross-tab protection and persisted theme', async ({
  page,
  context,
}) => {
  await page.goto('/ncre-practice/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await btn(page, '切换明暗主题').click()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.hero')).toBeVisible()
  await btn(page, '开始今日练习').click()
  await page.locator('.option').first().click()
  await context.setOffline(false)
  const other = await context.newPage()
  await other.goto('/ncre-practice/')
  await btn(other, '三级 嵌入式').click()
  await expect(page.getByRole('alert')).toContainText('其他标签页')
  await page.locator('.option').nth(2).click()
  expect((await data(other)).subject).toBe('embedded')
  expect(Object.values((await data(other)).courses.wps.current!.answers)[0].values).toEqual(['A'])
})

test('bad or disabled storage warns and leaves the original data available', async ({ page }) => {
  await page.goto(offline)
  await page.evaluate((k) => localStorage.setItem(k, 'not valid json'), storageKey)
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('原学习记录无法读取')
  await btn(page, '开始今日练习').click()
  await page.locator('.option').first().click()
  expect(await page.evaluate((k) => localStorage.getItem(k), storageKey)).toBe('not valid json')
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw Error('disabled')
      },
    })
  })
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('此浏览器不允许本地存储')
})
