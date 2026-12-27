import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { labs, materialKey, projects } from '../src/bank/labs'
import type { Lab } from '../src/core/model'
import { zipSync, unzipSync, strFromU8, strToU8 } from 'fflate'

test('each editable starter is unsolved; every automated point matches its example', async ({ page }) => {
  const built = await build({
    entryPoints: ['src/core/inspect.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'reader',
    write: false,
  })
  await page.addScriptTag({ content: built.outputFiles[0].text })
  const probe = (lab: Lab, data: Uint8Array) =>
    page.evaluate(
      ({ lab, encoded }) => {
        const input = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
        const api = (window as unknown as { reader: typeof import('../src/core/inspect') }).reader
        return api.inspect(input, lab)
      },
      { lab, encoded: Buffer.from(data).toString('base64') },
    )
  let count = 0
  for (const n of projects.keys())
    for (const lab of labs(n + 1)) {
      for (const done of [false, true]) {
        const input = readFileSync('materials/' + materialKey(n + 1, lab.topic, done))
        const checks = await probe(lab, input)
        const expected = Object.fromEntries(lab.steps.flatMap((s, i) => (s.rule ? [[String(i), done]] : [])))
        expect.soft(checks, lab.file + ' ' + (done ? 'example' : 'starter')).toEqual(expected)
        count += Object.keys(checks).length
      }
    }
  expect(count).toBe(240)
  const lab = labs(1)[1]
  await expect(probe(lab, new Uint8Array([4, 6, 7]))).rejects.toThrow(/无法识别/)
  await expect(probe(lab, readFileSync('materials/02/start.xlsx'))).rejects.toThrow(/本题不符/)
  const changed = unzipSync(readFileSync('materials/01/example.xlsx'))
  const path = 'xl/worksheets/sheet1.xml'
  const original = strFromU8(changed[path])
  changed[path] = strToU8(original.replace('D13*E13', 'D12*E13'))
  const results = await probe(lab, zipSync(changed))
  expect(results[0]).toBe(false)
  expect(results[1]).toBe(true)
  changed[path] = strToU8(original.replace('<v>16</v>', '<v>99</v>'))
  await expect(probe(lab, zipSync(changed))).rejects.toThrow(/原始数据有变化/)
  changed[path] = strToU8('<!DOCTYPE sheet><sheet/>')
  await expect(probe(lab, zipSync(changed))).rejects.toThrow(/XML/)
})
