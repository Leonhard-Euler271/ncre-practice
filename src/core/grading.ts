import { letters, type Field, type Question } from './model'

export type Response = {
  values: string[]
  checked?: boolean // Immediate feedback locks this item in a learning session.
  flag?: boolean
  fileChecks?: Record<string, boolean>
  inspected?: boolean
}
export type Answers = Record<string, Response>
export type Grade = {
  points: number
  max: number
  parts: boolean[]
  full: boolean
  attempted: boolean
  complete: boolean
}
export function normalize(value: string) {
  return value.normalize('NFKC').trim().replace(/[−–]/g, '-').replace(/\s+/g, ' ')
}
function decimal(raw: string): string | null {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null
  const [whole, frac = ''] = raw.replace(/^[+-]/, '').split('.')
  const number = (whole.replace(/^0+/, '') || '0') + '.' + frac.replace(/0+$/, '')
  return raw.startsWith('-') && number !== '0.' ? '-' + number : number
}
function hex(raw: string): string | null {
  if (!/^(?:0x)?[a-f\d]+$/i.test(raw)) return null
  return raw.toLowerCase().replace(/^0x/, '').replace(/^0+/, '') || '0'
}
export function accepts(field: Field, value: string) {
  const answer = normalize(value)
  if (!answer) return false
  return field.answers.some((key) => {
    key = normalize(key)
    switch (field.mode) {
      case 'compact': {
        const squash = (s: string) => s.replace(/\s/g, '').replace(/×/g, '*').toLowerCase()
        if (/^0x[\da-f]+$/i.test(key) && /^0x[\da-f]+$/i.test(answer)) return hex(answer) === hex(key)
        return squash(key) === squash(answer)
      }
      case 'exact':
        return answer === key
      case 'number':
        return decimal(key) !== null && decimal(key) === decimal(answer)
      case 'hex':
        return hex(key) !== null && hex(key) === hex(answer)
      default:
        return answer.toLowerCase() === key.toLowerCase()
    }
  })
}
export const partCount = (q: Question) =>
  q.kind === 'choice' ? 1 : q.kind === 'lab' ? q.steps.length : q.fields.length
export function grade(q: Question, response?: Response): Grade {
  const input = response?.values ?? []
  const items = Array.from({ length: partCount(q) }, (_, i) => input[i]?.trim() ?? '')
  const parts =
    q.kind === 'choice'
      ? [items[0] === letters[q.answer]]
      : q.kind === 'lab'
        ? q.steps.map((_, i) => items[i] === 'yes')
        : q.fields.map((field, i) => accepts(field, items[i]))
  if (
    q.kind === 'fill' &&
    q.personal?.refs.some(([v, n]) => v === 'r1' && n === 41) &&
    accepts(q.fields[0], items[1]) &&
    accepts(q.fields[1], items[0])
  )
    parts.fill(true)
  const points = parts.reduce((sum, ok, i) => sum + (ok ? (q.kind === 'lab' ? q.steps[i].points : 1) : 0), 0)
  return {
    points,
    max: q.points,
    parts,
    full: points === q.points,
    attempted: items.some(Boolean),
    complete: items.every(Boolean),
  }
}
export function results(qs: Question[], answers: Answers) {
  const grades = qs.map((q) => grade(q, answers[q.id]))
  const got = grades.reduce((n, g) => n + g.points, 0)
  const total = qs.reduce((n, q) => n + q.points, 0)
  const attempted = grades.filter((g) => g.attempted).length
  const complete = grades.filter((g) => g.complete).length
  const correct = grades.filter((g) => g.full).length
  const flags = qs.filter((q) => answers[q.id]?.flag).length
  return { grades, got, total, attempted, complete, correct, flags }
}
export function answerText(q: Question) {
  if (q.kind === 'choice') return letters[q.answer] + '. ' + q.options[q.answer]
  if (q.kind === 'lab')
    return q.steps
      .map((s, i) => `${s.sourceNo ?? i + 1}. ${s.text}（${s.points} 分）\n   ${s.hint}`)
      .join('\n')
  return q.fields
    .map(
      (f, i) =>
        `${i + 1}. ${f.prompt} → ${f.answers.join(' / ')}` + (q.kind === 'case' ? `（${f.why}）` : ''),
    )
    .join('\n')
}
