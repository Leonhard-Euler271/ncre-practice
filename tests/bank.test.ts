import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bank, courses, papers, questions, quick } from '../src/bank'
import { guide } from '../src/bank/guide'
import { extensions } from '../src/bank/extension'
import { choices, blanks, field, scenario } from '../src/bank/parser'
import { materialKey } from '../src/bank/labs'
import { letters, topics, syllabusTopics, type Question, type Subject } from '../src/core/model'
import { accepts, answerText, grade, results, partCount, type Answers } from '../src/core/grading'
import { decode, initialData, newSession, submit } from '../src/core/state'
import { csvCell } from '../src/core/files'

function solved(q: Question) {
  return {
    values:
      q.kind === 'choice'
        ? [letters[q.answer]]
        : q.kind === 'lab'
          ? q.steps.map(() => 'yes')
          : q.fields.map((f) => f.answers[0]),
  }
}

test('bank IDs, stems, sections, feedback and offline files', () => {
  assert.equal(bank.size, 1153)
  assert.equal(questions.filter((q) => q.paper <= 6).length, 504)
  assert.deepEqual(
    [courses.wps, courses.embedded].map((items) => items.filter((q) => q.paper <= 6).length),
    [138, 366],
  )
  assert.deepEqual(
    [quick('wps'), quick('embedded')].map((items) => items.filter((q) => q.paper <= 6).length),
    [120, 360],
  )
  assert.equal(new Set(questions.map((q) => q.stem)).size, questions.length)
  assert.deepEqual([courses.wps.length, courses.embedded.length], [385, 768])
  assert.deepEqual([quick('wps').length, quick('embedded').length], [320, 756])
  assert.deepEqual(new Set(Object.keys(guide)), new Set(Object.keys(topics)))
  let steps = 0,
    automatic = 0,
    gaps = 0
  for (const q of questions) {
    assert.equal(bank.get(q.id), q)
    assert.ok(q.stem.trim() && q.explain.trim() && answerText(q).trim())
    assert.ok(syllabusTopics[q.subject].includes(q.topic))
    assert.ok(guide[q.topic].units.length >= 2)
    const empty = grade(q)
    assert.equal(empty.points, 0)
    assert.equal(empty.attempted, false)
    assert.equal(grade(q, solved(q)).points, q.points, q.id)
    if (q.kind === 'choice') {
      assert.equal(q.options.length, 4)
      assert.equal(new Set(q.options.map((s) => s.normalize('NFKC'))).size, 4, q.id)
      for (const [i, letter] of letters.entries())
        assert.equal(grade(q, { values: [letter] }).full, i === q.answer)
    } else if (q.kind === 'lab') {
      if (!q.origin) {
        assert.ok(extensions[q.topic][q.paper - 1].every((s) => s.length > 0))
        steps += q.steps.length
        automatic += q.steps.filter((s) => s.rule).length
      }
      for (const s of q.steps) assert.ok(s.hint.length && s.text.length && s.points > 0)
      if (!q.origin)
        for (const done of [false, true]) {
          const bytes: Buffer = readFileSync('materials/' + materialKey(q.paper, q.topic, done))
          assert.equal(bytes.subarray(0, 2).toString(), 'PK')
        }
      assert.equal(grade(q, { values: ['yes', 'no'] }).points, q.steps[0].points)
    } else {
      if (!q.origin) gaps += q.fields.length
      assert.equal(partCount(q), q.kind === 'case' ? 20 : 2)
      for (const f of q.fields) {
        for (const a of f.answers) assert.ok(accepts(f, a), q.id + ' ' + f.prompt + ' ' + a)
        assert.ok(!accepts(f, '  '))
      }
      if (q.kind === 'case') {
        assert.ok(q.code?.length)
        assert.ok(q.program)
        const refs = Array.from(q.program.matchAll(/\{\{(\d+)\}\}/g), (m) => Number(m[1]))
        assert.ok(new Set(refs).size >= 5)
        assert.ok(refs.every((n) => n >= 1 && n <= q.fields.length))
      }
      const partial = grade(q, { values: [q.fields[0].answers[0]] })
      assert.equal(partial.points, 1)
      assert.equal(partial.complete, false)
    }
  }
  assert.deepEqual({ steps, automatic, gaps }, { steps: 138, automatic: 120, gaps: 600 })
})
for (const sub of Object.keys(papers) as Subject[]) {
  test(sub + ' · 6 complete papers · all reference answers yield 100, unanswered yields zero', () => {
    assert.equal(papers[sub].length, 6)
    const data = initialData()
    for (const p of papers[sub]) {
      const items = p.items
      assert.ok(items.every((q) => q.subject === sub && q.paper === p.no))
      const split = (['choice', 'fill', 'case', 'lab'] as const).map(
        (k) => items.filter((q) => q.kind === k).length,
      )
      assert.deepEqual(split, sub === 'wps' ? [20, 0, 0, 3] : [40, 20, 1, 0])
      if (sub === 'wps') {
        assert.equal(items.filter((q) => q.topic === 'common').length, 10)
        assert.deepEqual(
          items.slice(-3).map((q) => [q.topic, q.points]),
          [
            ['word', 30],
            ['sheet', 30],
            ['slides', 20],
          ],
        )
      }
      const answers: Answers = Object.fromEntries(items.map((q) => [q.id, solved(q)]))
      const perfect = results(items, answers)
      assert.equal(perfect.got, 100)
      assert.equal(perfect.correct, items.length)
      assert.equal(perfect.total, 100)
      assert.equal(results(items, {}).got, 0)
      const s = newSession(items, p.title, 'exam')
      data.courses[sub].current = { ...s, answers }
      data.courses[sub] = submit(data.courses[sub], bank)
      assert.deepEqual(decode(JSON.stringify(data), bank), data)
    }
  })
}
test('numeric, hex and exact fields reject partial values and support full-width input', () => {
  const n = field('数值', '#-1.5', '说明')
  assert.ok(accepts(n, ' −００１．５００ '))
  for (const v of ['-1.5 V', '-1.5001', '-1.5e0', '-1.5+0', '1.5', '']) assert.ok(!accepts(n, v))
  assert.ok(accepts(field('数值', '#0', '说明'), '-0.00'))
  const x = field('十六进制', '@0x1F', '说明')
  for (const v of ['１Ｆ', '0X001f', ' 1f ']) assert.ok(accepts(x, v))
  for (const v of ['31', '0x1', '0x1Fh', '0X']) assert.ok(!accepts(x, v))
  assert.ok(accepts(field('术语', 'CPU~中央处理器', '说明'), 'cpu'))
  assert.ok(!accepts(field('标识符', '!xValue', '说明'), 'XValue'))
})
test('malformed item sources fail early', () => {
  assert.throws(() => choices('wps', 1, 'common|prompt|A|B'))
  assert.throws(() => blanks(1, 'other|a|b|c|d|e|f'))
  assert.throws(() => scenario(1, 'stem', 'code', 'a||b', 'why'))
  assert.throws(() => field('q', 'one~~two', 'why'))
})
test('CSV retains quotes, line breaks and inert formula-like notes', () => {
  assert.equal(csvCell('A,"B"\nC'), '"A,""B""\nC"')
  for (const v of ['=1+1', ' @SUM(A1)', '\t-1', '＋1', '＝SUM(A1:A2)'])
    assert.ok(csvCell(v).startsWith('"\''))
})
