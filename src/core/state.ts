import { z } from 'zod'
import { duration, today, type Question, type Subject } from './model'
import { grade, type Answers, type Response, partCount } from './grading'

const subject = z.enum(['wps', 'embedded'])
const key = z.string().regex(/^(?:wps|embedded)-[0-9]+-[a-z0-9]+$/)
const time = z.number().int().min(0).max(8640000000000000)
const response = z.object({
  values: z.array(z.string().max(160)).max(30),
  flag: z.boolean().optional(),
  checked: z.boolean().optional(),
  fileChecks: z.record(z.string().regex(/^\d{1,2}$/), z.boolean()).optional(),
  inspected: z.boolean().optional(),
})
const session = z.object({
  id: z
    .string()
    .regex(/^[a-z\d-]+$/)
    .max(80),
  subject,
  title: z.string().min(1).max(80),
  fromLibrary: z
    .string()
    .max(64)
    .regex(/^(?:wps|embedded)(?:-[a-z0-9]+)*$/)
    .optional(),
  mode: z.enum(['practice', 'exam']),
  ids: z.array(key).min(1).max(3200),
  cursor: z.number().int().nonnegative(),
  started: time,
  ends: time.optional(),
  answers: z.record(key, response),
})
const attempt = session.extend({ finished: time, timeout: z.boolean() })
const progress = z.object({
  at: time,
  last: z.number().int().nonnegative(),
  tries: z.number().int().positive(),
  right: z.number().int().nonnegative(),
  streak: z.number().int().nonnegative(),
  due: time,
})
const daily = z.object({ items: z.number().int().nonnegative(), full: z.number().int().nonnegative() })
const sheet = z.object({ values: z.array(z.string().max(160)).max(20), checked: z.boolean() })
const course = z.object({
  sheets: z.record(key, sheet).optional(),
  current: session.nullable(),
  history: z.array(attempt).max(60),
  stars: z.array(key).max(3200),
  notes: z.record(key, z.string().max(4000)),
  progress: z.record(key, progress),
  days: z.record(z.string().regex(/^\d{4}-\d\d-\d\d$/), daily),
  read: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(200),
})
export const schema = z.object({
  format: z.literal('ncre-practice/v1'),
  subject,
  theme: z.enum(['light', 'dark', 'system']),
  goal: z.number().int().min(1).max(100),
  courses: z.object({ wps: course, embedded: course }),
})
export type AppData = z.infer<typeof schema>
export type Session = z.infer<typeof session>
export type Attempt = z.infer<typeof attempt>
export type Course = z.infer<typeof course>
export type Progress = z.infer<typeof progress>
export let storageKey = 'ncre-room:v1'
export function usePersonalProgress() {
  storageKey = 'ncre-room:v1:companion-1'
}
export const historyLimit = 60
export const maxBackup = 4 * 1024 * 1024
export const freshCourse = (): Course => ({
  current: null,
  history: [],
  stars: [],
  notes: {},
  progress: {},
  days: {},
  read: [],
})
export const initialData = (): AppData => ({
  format: 'ncre-practice/v1',
  subject: 'wps',
  theme: 'light',
  goal: 10,
  courses: { wps: freshCourse(), embedded: freshCourse() },
})
export function newSession(qs: Question[], title: string, mode: Session['mode'], now = Date.now()): Session {
  if (
    !qs.length ||
    qs.some((q) => q.subject !== qs[0].subject) ||
    new Set(qs.map((q) => q.id)).size !== qs.length
  )
    throw Error('练习范围不正确')
  return {
    id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 11),
    subject: qs[0].subject,
    title,
    mode,
    ids: qs.map((q) => q.id),
    cursor: 0,
    started: now,
    ends: mode === 'exam' ? now + duration : undefined,
    answers: {},
  }
}
export function changeAnswer(s: Session, id: string, patch: Partial<Response>): Session {
  const last = s.answers[id] || { values: [] }
  if (!s.ids.includes(id) || (last.checked && patch.values)) return s
  return { ...s, answers: { ...s.answers, [id]: { ...last, ...patch } } }
}
export function expired(s: Session, now = Date.now()) {
  return s.ends !== undefined && now >= s.ends
}
export const isWrong = (q: Question, course: Course) =>
  !!course.progress[q.id] && course.progress[q.id].last < q.points

export function logItem(c: Course, q: Question, answers: Answers, now: number): Course {
  const date = today(now)
  const day = c.days[date] || { items: 0, full: 0 }
  const p = c.progress[q.id]
  const g = grade(q, answers[q.id])
  const streak = g.full ? (p?.streak ?? 0) + 1 : 0
  const dueDate = new Date(now)
  // Local calendar days stay meaningful across DST transitions.
  dueDate.setDate(dueDate.getDate() + [0, 1, 3, 7, 14, 30][Math.min(streak, 5)])
  dueDate.setHours(0, 0, 0, 0)
  const stat: Progress = {
    at: now,
    last: g.points,
    tries: (p?.tries ?? 0) + 1,
    right: (p?.right ?? 0) + Number(g.full),
    streak,
    due: dueDate.getTime(),
  }
  return {
    ...c,
    progress: { ...c.progress, [q.id]: stat },
    days: { ...c.days, [date]: { items: day.items + 1, full: day.full + Number(g.full) } },
  }
}
export function checkItem(c: Course, q: Question, now = Date.now()): Course {
  const s = c.current
  if (
    !s ||
    s.mode !== 'practice' ||
    s.answers[q.id]?.checked ||
    !s.ids.includes(q.id) ||
    !grade(q, s.answers[q.id]).attempted
  )
    return c
  return { ...logItem(c, q, s.answers, now), current: changeAnswer(s, q.id, { checked: true }) }
}
export function submit(c: Course, bank: Map<string, Question>, now = Date.now()): Course {
  const s = c.current
  if (!s) return c
  const timeout = expired(s, now)
  const finished = timeout ? s.ends! : Math.max(now, s.started)
  const record: Attempt = { ...s, finished, timeout }
  let out: Course = { ...c, current: null, history: [record, ...c.history].slice(0, historyLimit) }
  for (const id of s.ids) {
    const q = bank.get(id)!
    if (!s.answers[id]?.checked && (s.mode === 'exam' || grade(q, s.answers[id]).attempted))
      out = logItem(out, q, s.answers, finished)
  }
  return out
}
export function closeExpired(data: AppData, bank: Map<string, Question>, now = Date.now()) {
  let next = data
  for (const sub of ['wps', 'embedded'] as const) {
    const c = next.courses[sub]
    if (c.current && expired(c.current, now))
      next = { ...next, courses: { ...next.courses, [sub]: submit(c, bank, now) } }
  }
  return next
}
export function pickQuestions(all: Question[], c: Course, n: number, now = Date.now(), random = Math.random) {
  const groups = all.map((q) => {
    const p = c.progress[q.id]
    const rank = !p ? 2 : p.last < q.points ? 0 : p.due <= now ? 1 : 3
    return { q, rank, tie: random() }
  })
  return groups
    .sort((a, b) => a.rank - b.rank || a.tie - b.tie)
    .slice(0, n)
    .map((v) => v.q)
}

function verifyCourse(c: Course, sub: Subject, bank: Map<string, Question>) {
  const find = (id: string) => {
    const q = bank.get(id)
    if (!q || q.subject !== sub) throw Error('题目与科目不匹配')
    return q
  }
  ;[...c.stars, ...Object.keys(c.notes), ...Object.keys(c.progress)].forEach(find)
  if (new Set(c.stars).size !== c.stars.length) throw Error('重复的收藏')
  for (const [id, entry] of Object.entries(c.sheets ?? {})) {
    const q = find(id)
    if (!q.origin || entry.values.length !== q.origin.fields.length) throw Error('资料对照记录不正确')
    if (q.kind === 'choice' && !/^[A-D]?$/.test(entry.values[0])) throw Error('资料选项不正确')
  }
  for (const [id, p] of Object.entries(c.progress)) {
    if (p.last > find(id).points || p.right > p.tries || p.streak > p.right) throw Error('进度不正确')
  }
  for (const s of [c.current, ...c.history]) {
    if (!s) continue
    if (s.subject !== sub || s.cursor >= s.ids.length || new Set(s.ids).size !== s.ids.length)
      throw Error('练习位置不正确')
    if (s.mode === 'exam' ? s.ends !== s.started + duration : s.ends !== undefined)
      throw Error('倒计时不正确')
    s.ids.forEach(find)
    for (const [id, r] of Object.entries(s.answers)) {
      const q = find(id)
      if (!s.ids.includes(id) || r.values.length > partCount(q) || (s.mode === 'exam' && r.checked))
        throw Error('练习记录不正确')
      if (q.kind === 'choice' && r.values.some((v) => !/^[A-D]?$/.test(v))) throw Error('选项不正确')
      if (q.kind === 'lab' && r.values.some((v) => !['', 'yes', 'no'].includes(v)))
        throw Error('自评项不正确')
    }
  }
}
export function decode(raw: string, bank: Map<string, Question>): AppData {
  if (raw.length > maxBackup) throw Error('备份超过容量限制')
  const data = schema.parse(JSON.parse(raw))
  verifyCourse(data.courses.wps, 'wps', bank)
  verifyCourse(data.courses.embedded, 'embedded', bank)
  return data
}
