import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const offline = pathToFileURL(resolve('artifacts/NCRE-Practice.html')).href

test('responsive screens · all routes fit phone, tablet, landscape and laptop widths', async ({ page }) => {
  test.setTimeout(90000)
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  const widths = [
    320, 360, 375, 390, 430, 580, 581, 660, 735, 736, 768, 900, 959, 960, 1024, 1120, 1121, 1279, 1280, 1366,
    1440, 1920,
  ]
  async function check(name: string, all = false) {
    for (const w of all ? widths : [320, 390, 580, 600, 768, 960, 1121, 1280, 1440]) {
      await page.setViewportSize({ width: w, height: w === 600 ? 400 : 825 })
      const bad = await page.evaluate(() => {
        const report: string[] = []
        const root = document.documentElement
        if (root.scrollWidth > root.clientWidth + 1) {
          report.push('page +' + (root.scrollWidth - root.clientWidth))
          for (const el of Array.from(document.querySelectorAll('main *,.global *'))) {
            if (
              el.getBoundingClientRect().right > innerWidth + 1 &&
              !el.closest('.section-tabs,.segments,.nav-sections,pre,.tabs')
            )
              report.push(el.tagName + '.' + el.className)
            if (report.length > 4) break
          }
        }
        for (const el of document.querySelectorAll(
          '.global-inner,.a-index-body,.a-actions,.a-side,.a-filters,.a-page-controls,.a-variant,.a-content,.a-collection,.session-bar,.q-action,.hero h1,.tool-readout,.row-summary,.daily-main,.q-toolbar,.tool-box,.paper-card,.brand,.timer,.topic-row,.q-meta,.section-head,.subject-switch,.topics-list',
        )) {
          if (el.scrollWidth > el.clientWidth + 2)
            report.push(el.tagName + '.' + el.className + ' +' + (el.scrollWidth - el.clientWidth))
        }
        return report
      })
      if (bad.length) issues.push(name + ' ' + w + ' ' + bad.join(' '))
    }
  }
  await page.goto(offline)
  for (const subject of ['wps', 'embedded']) {
    if (subject === 'embedded') await page.getByRole('button', { name: '三级 嵌入式' }).click()
    for (const route of [
      'home',
      'study',
      'papers',
      'archive',
      subject === 'wps' ? 'archive/101-wps-101-sheet1' : 'archive/102-embedded-102-case',
      'review/all',
      'history',
      'tools',
    ]) {
      await page.goto(offline + '#' + route)
      await page.waitForFunction(
        (hash) => document.querySelector('nav a.active')?.getAttribute('href') === '#' + hash,
        route.split('/')[0],
      )
      await check(subject + ' ' + route, route === 'home')
      if (route === 'tools') {
        for (const tab of [1, 2]) {
          await page.locator('.tool-tabs button').nth(tab).click()
          await check(subject + ' experiment ' + tab)
        }
      }
    }
    await page.locator('nav a[href="#papers"]').click()
    await page.getByRole('button', { name: '不限时练习' }).first().click()
    await page.locator('.option').first().click()
    await check(subject + ' choices', true)
    await page.locator('.session-aside .nav-grid button').last().click()
    await page
      .locator(subject === 'wps' ? '.lab-step' : '.field-row')
      .first()
      .waitFor()
    await check(subject + ' long question')
    await page.locator('.session-bar .primary').click()
    await page.getByRole('button', { name: '确认交卷', exact: true }).click()
    await page.locator('.ring-score').waitFor()
    await check(subject + ' report')
  }
  expect(issues).toEqual([])
})
