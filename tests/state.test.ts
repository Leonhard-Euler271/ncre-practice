import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bank, courses, papers } from '../src/bank'
import { duration, formatTime, letters, today, type Choice } from '../src/core/model'
import {
  changeAnswer,
  checkItem,
  closeExpired,
  decode,
  expired,
  freshCourse,
  historyLimit,
  initialData,
  isWrong,
  logItem,
  newSession,
  pickQuestions,
  submit,
  type Course,
} from '../src/core/state'

const [a, b, c, d] = courses.wps.slice(0, 4) as Choice[]
const at = new Date(2026, 11, 30, 23, 55, 0).getTime()
const right = (q: Choice) => ({ values: [letters[q.answer]] })
const wrong = (q: Choice) => ({ values: [letters[(q.answer + 1) % 4]] })

test('practice feedback locks once, flags stay editable, abandoned blanks are not counted', () => {
  const s = newSession([a, b, c], '练习', 'practice', at)
  let course: Course = { ...freshCourse(), current: changeAnswer(s, a.id, wrong(a)) }
  assert.equal(checkItem(course, b, at), course)
  course = checkItem(course, a, at)
  const checked = course.current!
  assert.equal(checkItem(course, a, at + 1), course)
  assert.equal(changeAnswer(checked, a.id, right(a)), checked)
  assert.equal(changeAnswer(checked, d.id, right(d)), checked)
  course.current = changeAnswer(changeAnswer(checked, a.id, { flag: true }), b.id, right(b))
  course = submit(course, bank, at + 10)
  assert.equal(course.current, null)
  assert.equal(course.history[0].answers[a.id].flag, true)
  assert.deepEqual(course.days[today(at)], { items: 2, full: 1 })
  assert.equal(course.progress[a.id].tries, 1)
  assert.ok(isWrong(a, course))
  assert.equal(course.progress[c.id], undefined)
  assert.equal(submit(course, bank), course)
  course.current = changeAnswer(newSession([a], '重练', 'practice', at + 20), a.id, right(a))
  course = submit(course, bank, at + 30)
  assert.equal(course.progress[a.id].tries, 2)
  assert.ok(!isWrong(a, course))
  assert.equal(course.history[1].answers[a.id].values[0], wrong(a).values[0])
})
test('exam deadline survives reload, respects both courses and logs at cutoff', () => {
  const copy = initialData()
  const s = newSession([a, b], '定时', 'exam', at)
  assert.equal(s.ends, at + 7200000)
  assert.equal(expired(s, at + duration - 1), false)
  assert.equal(expired(s, at + duration), true)
  copy.courses.wps.current = changeAnswer(s, a.id, right(a))
  copy.courses.embedded.current = newSession(papers.embedded[0].items, '另一科', 'exam', at + 90000)
  assert.equal(checkItem(copy.courses.wps, a, at), copy.courses.wps)
  const saved = decode(JSON.stringify(copy), bank)
  const once = closeExpired(saved, bank, at + duration)
  assert.equal(once.courses.wps.current, null)
  assert.ok(once.courses.embedded.current)
  assert.ok(once.courses.wps.history[0].timeout)
  assert.equal(once.courses.wps.history[0].finished, s.ends)
  assert.ok(isWrong(b, once.courses.wps))
  assert.deepEqual(once.courses.wps.days['2026-12-31'], { items: 2, full: 1 })
  const later = closeExpired(once, bank, at + 10 * duration)
  assert.equal(later.courses.embedded.history[0].finished, at + duration + 90000)
  assert.equal(later.courses.wps.history.length, 1)
  assert.equal(closeExpired(later, bank, at + 20 * duration), later)
  assert.deepEqual([formatTime(7200), formatTime(1), formatTime(-1)], ['02:00:00', '00:01', '00:00'])
})
test('spaced practice prioritizes missed items, due, unseen, then future', () => {
  let course = freshCourse()
  for (const days of [1, 3, 7, 14, 30, 30]) {
    course = logItem(course, a, { [a.id]: right(a) }, at)
    const next = new Date(at)
    next.setDate(next.getDate() + days)
    next.setHours(0, 0, 0, 0)
    assert.equal(course.progress[a.id].due, next.getTime())
  }
  course = logItem(course, a, { [a.id]: wrong(a) }, at)
  assert.equal(course.progress[a.id].streak, 0)
  course = logItem(course, b, { [b.id]: right(b) }, at - 86400000)
  course = logItem(course, d, { [d.id]: right(d) }, at)
  assert.deepEqual(
    pickQuestions([c, d, b, a], course, 4, at, () => 0),
    [a, b, c, d],
  )
})
test('invalid imports and cross-subject or duplicate questions are rejected', () => {
  assert.throws(() => newSession([a, a], 'x', 'practice'))
  assert.throws(() => newSession([a, courses.embedded[0]], 'x', 'practice'))
  assert.throws(() => newSession([], 'x', 'practice'))
  const bad = (data: unknown) => assert.throws(() => decode(JSON.stringify(data), bank))
  const data = initialData()
  bad({ ...data, goal: 0 })
  bad({ ...data, format: 'next' })
  data.courses.wps.stars = [courses.embedded[0].id]
  bad(data)
  data.courses.wps.stars = []
  const s = newSession([a], '考试', 'exam', at)
  for (const current of [
    { ...s, cursor: 1 },
    { ...s, ends: at + 5 },
    { ...s, ids: ['wps-666-x'] },
    changeAnswer(s, a.id, { checked: true }),
    changeAnswer(s, a.id, { values: ['E'] }),
  ]) {
    data.courses.wps.current = current
    bad(data)
  }
})
test('history retains 60 scripts; long-term item statistics survive', () => {
  let course = freshCourse()
  for (let i = 0; i < historyLimit + 5; i++) {
    const s = newSession([a], '模拟卷', 'exam', at + i)
    course = submit({ ...course, current: changeAnswer(s, a.id, right(a)) }, bank, at + i + 1)
  }
  assert.equal(course.history.length, historyLimit)
  assert.equal(course.progress[a.id].right, historyLimit + 5)
})
