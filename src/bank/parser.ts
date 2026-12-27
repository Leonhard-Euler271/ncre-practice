import { type Subject, type Topic, type Choice, type Written, type Field, topics, pad } from '../core/model'

import { programs } from './programs'

// The editorial text always lists the key first. Shuffle once, deterministically, per item.
// Neither a reload nor opening a historical paper changes the answer letters.
function order(seed: string, values: string[]) {
  let state = 2166136261
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0
  const out = [...values]
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    const j = Math.floor((state / 4294967296) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
function lines(raw: string) {
  return raw
    .trim()
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('//'))
}
export function choices(subject: Subject, paper: number, raw: string): Choice[] {
  const rows = lines(raw)
  const positions = order(
    subject + paper,
    rows.map((_, i) => String(i % 4)),
  )
  return rows.map((line, index) => {
    const row = line.split('|').map((s) => s.trim())
    const [topic, stem, key, ...rest] = row
    if (row.length !== 7 || !(topic in topics) || row.some((s) => !s)) throw new Error('单选格式错误 ' + line)
    const id = `${subject}-${paper}-c${pad(index + 1)}`
    const options = order(id, rest.slice(0, 3))
    options.splice(Number(positions[index]), 0, key)
    return {
      id,
      subject,
      paper,
      kind: 'choice',
      topic: topic as Topic,
      stem,
      options,
      answer: options.indexOf(key),
      explain: rest[3],
      points: 1,
    }
  })
}
export function field(prompt: string, key: string, why: string): Field {
  let mode: Field['mode'] = 'insensitive'
  if (key.startsWith('!')) {
    mode = 'exact'
    key = key.slice(1)
  } else if (key.startsWith('#')) {
    mode = 'number'
    key = key.slice(1)
  } else if (key.startsWith('@')) {
    mode = 'hex'
    key = key.slice(1)
  }
  const answers = key.split('~').map((s) => s.trim())
  if (!prompt || !why || answers.some((s) => !s)) throw new Error('答案为空 ' + prompt)
  return { prompt, answers, why, mode }
}
export function blanks(paper: number, raw: string): Written[] {
  return lines(raw).map((line, index) => {
    const row = line.split('|').map((s) => s.trim())
    const [topic, stem, p1, a1, p2, a2, explain] = row
    if (row.length !== 7 || !(topic in topics) || row.some((s) => !s)) throw new Error('填空格式错误 ' + line)
    return {
      id: `embedded-${paper}-f${pad(index + 1)}`,
      subject: 'embedded',
      paper,
      topic: topic as Topic,
      kind: 'fill',
      stem,
      fields: [field(p1, a1, explain), field(p2, a2, explain)],
      explain,
      points: 2,
    }
  })
}
export function scenario(paper: number, stem: string, code: string, raw: string, explain: string): Written {
  const fields = lines(raw).map((line) => {
    const row = line.split('|').map((s) => s.trim())
    if (row.length !== 3) throw new Error('综合题格式错误 ' + line)
    return field(row[0], row[1], row[2])
  })
  return {
    id: `embedded-${paper}-case`,
    subject: 'embedded',
    paper,
    kind: 'case',
    topic: 'hardware',
    stem,
    code: code.trim(),
    program: programs[paper],
    fields,
    explain,
    points: fields.length,
  }
}
