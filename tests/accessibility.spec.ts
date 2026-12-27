import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('automated WCAG checks on the dashboard, practice, review, tools and dark mode', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/ncre-practice/')
  const errors = new Set<string>()
  async function audit(view: string) {
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    for (const rule of scan.violations) {
      for (const node of rule.nodes.slice(0, 4)) {
        errors.add(
          [view, rule.id, node.target.join(', '), node.failureSummary?.split('\n').at(-1)].join(' | '),
        )
      }
    }
  }
  await audit('home')
  await page.locator('a[href="#study"]').click()
  await page.locator('.builder').waitFor()
  await audit('study')
  await page.locator('nav a[href="#archive"]').click()
  await page.locator('.a-collection').first().waitFor()
  await audit('archive')
  await page.locator('.authority .a-actions a').click()
  await page.locator('.a-sheet button[type="submit"]').click()
  await audit('reference')
  await page.locator('a[href="#review"]').click()
  await page.locator('.search').waitFor()
  await audit('review')
  await page.locator('a[href="#papers"]').click()
  await page.getByRole('button', { name: '不限时练习' }).first().click()
  await page.getByRole('button', { name: '第 21 题', exact: true }).click()
  await page.locator('.lab-files').waitFor()
  await audit('operation')
  await page.locator('.back').click()
  await page.getByRole('button', { name: '三级 嵌入式' }).click()
  await page.locator('a[href="#tools"]').click()
  await page.getByRole('button', { name: '单步执行' }).click()
  await audit('arm')
  await page.getByRole('button', { name: '切换明暗主题' }).click()
  await page.locator('a[href="#home"]').click()
  await page.locator('.hero').waitFor()
  await audit('dark')
  await page.goto('/ncre-practice/#archive/102-embedded-102-case')
  await page.locator('.a-sheet button[type="submit"]').click()
  await audit('reference-dark')
  await page.locator('a[href="#papers"]').click()
  await page.getByRole('button', { name: '不限时练习' }).last().click()
  await page.getByRole('button', { name: '第 61 题', exact: true }).click()
  await page.locator('.case-program').waitFor()
  await audit('case')
  expect([...errors]).toEqual([])
})
