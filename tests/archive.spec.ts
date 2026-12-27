import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strFromU8, strToU8, zipSync, unzipSync } from 'fflate'
import { build } from 'esbuild'
import { bank } from '../src/bank'
import { archiveLabs, archiveLink, archiveKey, fromGroup } from '../src/bank/archive'
import { sourceURL } from '../src/bank/archive/sources'
import { storageKey, decode } from '../src/core/state'
import { letters } from '../src/core/model'

const app = pathToFileURL(resolve('artifacts/NCRE-Practice.html')).href
const at = (p: Page, label: string) => p.getByRole('button', { name: label, exact: true })
const data = async (p: Page) =>
  decode(await p.evaluate((key) => localStorage.getItem(key)!, storageKey), bank)
async function file(p: Page, label: string) {
  const pending = p.waitForEvent('download')
  await at(p, label).click()
  const data = await pending
  return { name: data.suggestedFilename(), bytes: await readFile(await data.path()) }
}
test('deep link, source comparison, variant grade, notes, retry and exam guard', async ({ page }) => {
  const q = fromGroup(102)!.items[0]
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const requests: string[] = []
  page.on('request', (r) => {
    if (/^https?:/i.test(r.url())) requests.push(r.url())
  })
  await page.goto(app + archiveLink(q))
  await expect(page.locator('.a-focus')).toHaveText(q.origin.focus)
  await expect(page.getByRole('link', { name: '打开原题' })).toHaveAttribute('href', sourceURL(q.origin))
  await expect(page.locator('.o-explainer')).toHaveCount(0)
  await at(page, 'A').click()
  await page.reload()
  await expect(at(page, 'A')).toHaveAttribute('aria-pressed', 'true')
  await at(page, '核对并看解析').click()
  await expect(page.locator('.a-key')).toContainText('待复核')
  await expect(page.locator('.o-explainer')).toContainText(q.origin.reasoning)
  await at(page, '收藏题目').click()
  await page.getByLabel('我的笔记').fill('处理器分类的条件')
  const d = await data(page)
  expect(d.subject).toBe('embedded')
  expect(d.courses.embedded.notes[q.id]).toBe('处理器分类的条件')
  expect(d.courses.embedded.progress[q.id]).toBeUndefined()
  await at(page, '练一道变式').click()
  await expect(page.locator('.q-stem')).toHaveText(q.stem)
  await expect(page.locator('.o-recap')).toHaveCount(0)
  if (q.kind !== 'choice') throw Error('expected a choice')
  await page.locator('.option').nth(q.answer).click()
  await at(page, '检查答案').click()
  await expect(page.locator('.origin-recap')).toContainText(q.origin.reasoning)
  await page.locator('.origin-recap summary').click()
  await page.getByRole('link', { name: '打开历年题解' }).click()
  await expect(page.locator('.a-key')).toContainText('待复核')
  await expect(page.locator('.a-variant')).toContainText('最近 1/1 分')
  expect((await data(page)).courses.embedded.current!.answers[q.id].values).toEqual([letters[q.answer]])
  await at(page, '重新作答').click()
  await at(page, 'C').click()
  await at(page, '核对并看解析').click()
  await expect(page.locator('.a-key')).toContainText('答案相符')
  await page.goto(app + '#papers')
  await page.locator('.paper-card .btn.primary').first().click()
  await at(page, '开始计时').click()
  await page.locator('.session-bar').waitFor()
  await page.goto(app + '#archive/102')
  await expect(page.locator('main')).toContainText('模拟考试正在计时')
  await expect(page.locator('.a-sheet,.a-variant,.a-collection')).toHaveCount(0)
  expect(errors).toEqual([])
  expect(requests).toEqual([])
})
test('catalog filters, independent reading and downloads for WPS', async ({ page }) => {
  await page.goto(app + '#archive')
  await expect(page.locator('.a-collection')).toHaveCount(11)
  await page.getByLabel('资料年份').selectOption('2025')
  await at(page, '考后回忆').click()
  await page.getByLabel('搜索历年题解').fill('快递')
  await expect(page.locator('.a-found a')).toHaveCount(1)
  await page.locator('.a-found a').click()
  const lab = archiveLabs.find((q) => q.topic === 'sheet' && q.origin.set === 14)!
  await expect(page.locator('.a-focus')).toHaveText(lab.origin.focus)
  await expect(page.locator('.a-cite a').first()).toHaveAttribute('href', sourceURL(lab.origin))
  await page.locator('.a-instructions summary').click()
  await expect(page.locator('.a-verdict')).toContainText('1.01')
  await at(page, '标记已读').click()
  const first = await file(page, '下载素材')
  expect(first.name).toBe(lab.file)
  const path = 'xl/worksheets/sheet1.xml'
  expect(strFromU8(unzipSync(first.bytes)[path])).not.toContain('<f>')
  const solved = await file(page, '公式参考')
  expect(strFromU8(unzipSync(solved.bytes)[path])).toContain('ROUNDUP')
  const guide = await file(page, '本组讲义')
  expect(guide.bytes.toString().match(/<article id=/g)).toHaveLength(3)
  await at(page, '开始实操').click()
  const picker = page.locator('.lab-files input[type=file]')
  await picker.setInputFiles({
    name: solved.name,
    buffer: solved.bytes,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  await expect(page.locator('.check-result')).toContainText('3/3')
  expect((await data(page)).courses.wps.current!.answers[lab.id].values).toEqual(['yes', 'yes', 'yes', ''])
  await at(page, '已达成').last().click()
  await at(page, '检查答案').click()
  await expect(page.locator('.lab-files')).toContainText('公式参考')
  await expect(page.locator('.origin-recap')).toContainText(lab.origin.reasoning)
  await page.goto(app + '#archive/101-wps-101-word1')
  await expect(page.locator('.o-explainer li')).toHaveCount(11)
  await at(page, '开始实操').click()
  await at(page, '替换并开始').click()
  await expect(page.locator('.lab-files')).toContainText('逐项自评')
  await expect(at(page, '检查我的文件')).toHaveCount(0)
  expect((await file(page, '下载素材')).name).toContain('论文')
})
test('mobile case and double blank, alternate answers, search within a group', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto(app + '#archive/102-embedded-102-case')
  const cells = page.locator('.a-field input')
  await expect(cells).toHaveCount(20)
  await cells.nth(2).fill('0.06144')
  await cells.nth(5).fill('0xFFFFFFF5')
  await cells.last().fill('OSStart()')
  await at(page, '核对并看解析').click()
  await expect(page.locator('.a-key')).toContainText('3/20')
  await expect(page.locator('.o-caution')).toContainText('掩码')
  await page.reload()
  await expect(cells.last()).toHaveValue('OSStart()')
  await at(page, '选题跳转').click()
  await page.getByLabel('本组查找').fill('IP 核的交付形态')
  await page.locator('.a-index a').first().click()
  await expect(cells).toHaveCount(2)
  await cells.first().fill('软')
  await cells.last().fill('硬')
  await at(page, '核对并看解析').click()
  await expect(page.locator('.a-key')).toContainText('2/2')
  await page.getByRole('button', { name: '二级 WPS' }).click()
  await expect(page.locator('.a-collection')).toHaveCount(11)
  await expect(at(page, '二级 WPS')).toHaveAttribute('aria-pressed', 'true')
})

test('verify all 36 columns against workbooks, including bad trailing formulas and changed inputs', async ({
  page,
}) => {
  const built = await build({
    entryPoints: ['src/core/inspect.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'reader',
    write: false,
  })
  await page.addScriptTag({ content: built.outputFiles[0].text })
  const files = unzipSync(readFileSync('materials/archive.zip'))
  const labs = archiveLabs.filter((q) => q.topic === 'sheet')
  let count = 0
  for (const q of labs) {
    const original = files[archiveKey(q).slice(8)],
      done = files[archiveKey(q, true).slice(8)]
    const probe = (data: Uint8Array) =>
      page.evaluate(
        ({ q, encoded, solution }) => {
          const unpack = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0))
          const api = (window as unknown as { reader: typeof import('../src/core/inspect') }).reader
          return api.inspect(unpack(encoded), q, unpack(solution))
        },
        { q, encoded: Buffer.from(data).toString('base64'), solution: Buffer.from(done).toString('base64') },
      )
    const start = await probe(original)
    const full = await probe(done)
    expect(Object.values(start).every((v) => !v)).toBeTruthy()
    expect(Object.values(full).every(Boolean)).toBeTruthy()
    count += Object.keys(full).length
    const parts = unzipSync(done),
      name = 'xl/worksheets/sheet1.xml',
      src = strFromU8(parts[name])
    const col = q.steps.find((s) => s.rule)!.rule
    parts[name] = strToU8(src.replace(new RegExp('(<c r="' + col + '9"[^>]*><f>).*?(</f>)'), '$1INVALID()$2'))
    expect(Object.values(await probe(zipSync(parts))).filter(Boolean)).toHaveLength(
      Object.keys(full).length - 1,
    )
    parts[name] = strToU8(src.replace('<t>', '<t>不符'))
    await expect(probe(zipSync(parts))).rejects.toThrow(/本题不符/)
  }
  expect(count).toBe(36)
})
