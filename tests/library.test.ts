import { test } from 'node:test'
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { kit, kitCount, kitLabel } from '../src/bank/library'
import { bank, sectionOf } from '../src/bank'
import { additional } from '../src/bank/sets'
import { newSession, decode, initialData, submit } from '../src/core/state'
import { type Question, letters, range } from '../src/core/model'
import { parsePack } from '../src/core/pack'
import { printable, publicSheets } from '../src/core/print-kit'
import { indicators } from '../src/core/compare'
import { grade, results } from '../src/core/grading'

const perfect = (q: Question) => ({
  values:
    q.kind === 'choice'
      ? [letters[q.answer]]
      : q.kind === 'lab'
        ? q.steps.map(() => 'yes')
        : q.fields.map((f) => f.answers[0]),
})
test('22 focused papers have unique slots within each course, valid grading, grouping, history and reference links', () => {
  assert.deepEqual([additional.wps.length, additional.embedded.length], [120, 244])
  for (const sub of ['wps', 'embedded'] as const) {
    const assigned = new Set()
    const print = publicSheets(sub)
    const ws = sub === 'wps'
    assert.equal(print.length, ws ? 16 : 6)
    for (const i of range(kitCount(sub))) {
      const paper = kit(sub, i + 1)
      const questions = paper.items
      assert.equal(questions.length, ws ? 23 : 61)
      assert.equal(paper.local, false)
      assert.deepEqual(kit(sub, i + 1, true).items, questions)
      assert.equal(paper.substitutions.length, Number(ws && i === 15))
      const groups = new Map<string, number>()
      for (const q of questions) {
        assert.equal(assigned.has(q.id), false, q.id)
        assigned.add(q.id)
        assert.equal(bank.get(q.id), q)
        assert.equal(q.subject, sub)
        assert(!q.personal)
        if (q.kind === 'lab') assert(!q.operation)
        if (q.kind === 'case') assert.equal(q.fields.length, 20)
        groups.set(sectionOf(q), (groups.get(sectionOf(q)) || 0) + q.points)
      }
      assert.deepEqual([...groups.values()], ws ? [10, 10, 30, 30, 20] : [40, 40, 20])
      const s = newSession(questions, kitLabel(paper), 'exam')
      s.answers = Object.fromEntries(questions.map((q) => [q.id, perfect(q)]))
      const score = results(questions, s.answers)
      assert.equal(score.got, 100)
      assert.equal(score.total, 100)
      const store = initialData()
      store.courses[sub] = submit({ ...store.courses[sub], current: s }, bank)
      assert.deepEqual(decode(JSON.stringify(store), bank).courses[sub].history[0].ids, s.ids)
      const css = print[i].html
      assert.equal(css.match(/<article /g)?.length, questions.length * 2)
      assert.doesNotMatch(css, /<script|https?:\/\/|\{\{\d+\}\}|undefined/)
      assert(css.includes('答案与解析'))
    }
    assert.throws(() => kit(sub, 0))
    assert.throws(() => kit(sub, kitCount(sub) + 1))
  }
})

const sample = {
  subject: 'wps',
  kind: 'choice',
  topic: 'sheet',
  stem: '测试题 <img src=x>',
  options: ['A', 'B', 'C', 'D'],
  answer: 2,
  refs: [
    ['w400', 351, 11],
    ['w300', 14, 12],
  ],
  explain: '<script>test</script>',
}
const lab = {
  topic: 'sheet',
  n: 14,
  authored: true,
  intro: '测试数据',
  steps: [1, 2, 3, 4, 6, 7].map((n) => [n, '要求' + n, '演示操作' + n]),
}
const pack = {
  format: 'ncre-companion-1',
  items: [sample],
  labs: [lab],
  checks: [[14, 'xlsx', { f: [0, 20] }]],
}
test('personal packs keep multiple locators, original step numbering, manual scores and inert content', () => {
  const parsed = parsePack('\uFEFF' + JSON.stringify(pack))
  assert.equal(parsed.items.length, 1)
  assert.equal(parsed.items[0].personal.refs.length, 2)
  assert.equal(bank.has(parsed.items[0].id), false)
  const q = parsed.labs[0]
  assert.equal(q.steps[4].sourceNo, 6)
  assert.equal(grade(q, perfect(q)).points, 30)
  assert.equal(grade(q, { values: ['yes', 'no'] }).points, 5)
  const html = printable({ ...kit('wps', 14), local: true, items: [...parsed.items, ...parsed.labs] })
  assert.doesNotMatch(html, /<script|<img src=x>/)
  assert(html.includes('&lt;script&gt;'))
  assert(html.includes('□ 06'))
})
test('reject duplicate locators, malformed papers, foreign fields and unknown metrics', () => {
  const bad: unknown[] = [
    {},
    { ...pack, format: 'other' },
    { ...pack, items: [sample, sample] },
    { ...pack, labs: [lab, lab] },
    { ...pack, checks: [[14, 'xlsx', { link: [5, 7] }]] },
    { ...pack, checks: [] },
    {
      ...pack,
      labs: [
        {
          ...lab,
          steps: [
            [1, 'first', 'hint'],
            [1, 'again', 'hint'],
          ],
        },
      ],
    },
    ...[
      { id: 'override' },
      { options: ['A', 'A', 'C', 'D'] },
      { answer: 10 },
      { topic: 'arm' },
      { refs: [['r1', 4, 0]] },
      { pics: ['https://example.org/image'] },
      { refs: [['w300', 301, 2]] },
    ].map((extra) => ({ ...pack, items: [{ ...sample, ...extra }] })),
  ]
  for (const p of bad) assert.throws(() => parsePack(JSON.stringify(p)))
  assert.throws(() => parsePack('not json'))
})
test('local fill normalization keeps bit widths and accepts swapped pairs only when indicated', () => {
  const read = (seq: number, solutions: string[][]) =>
    parsePack(
      JSON.stringify({
        format: pack.format,
        items: [
          {
            subject: 'embedded',
            kind: 'fill',
            topic: 'hardware',
            stem: '【1】与【2】',
            refs: [['r1', seq, 0]],
            solutions,
          },
        ],
      }),
    ).items[0]
  const q = read(41, [['串口'], ['并口']])
  assert(grade(q, { values: ['并口', '串口'] }).full)
  assert(!grade(q, { values: ['并口', '并口'] }).full)
  const n = read(42, [['00000001'], ['0x0A']])
  assert(!grade(n, { values: ['1', 'a'] }).full)
  assert(grade(n, { values: ['00000001', '0XA'] }).full)
  assert.throws(() => read(43, [['一空']]))
})

test('comparison counts only selected OOXML parts and never stores the document text', () => {
  const build = (body: string) =>
    zipSync({ 'xl/worksheets/sheet1.xml': strToU8(body), 'xl/sharedStrings.xml': strToU8('<f>skipped</f>') })
  const bytes = build('<x:worksheet><x:f>PRIVATE</x:f><f t="abc"/><mergeCell/></x:worksheet>')
  const count = indicators(bytes, 'xlsx')
  assert.deepEqual([count.worksheet, count.f, count.mergeCell], [1, 2, 1])
  assert(!JSON.stringify(count).includes('PRIVATE'))
  assert.throws(() => indicators(bytes, 'docx'))
  assert.throws(() => indicators(build('<!DOCTYPE x>'), 'xlsx'))
})
