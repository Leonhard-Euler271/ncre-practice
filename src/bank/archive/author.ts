import { choices, blanks, field, scenario } from '../parser'
import { groups, type Linked, type SourceId, type Origin } from './sources'
import type { Field } from '../../core/model'
const split = (raw: string, n: number) =>
  raw
    .trim()
    .split('\n')
    .map((line) => {
      const parts = line
        .trim()
        .split('|')
        .map((s) => s.trim())
      if (parts.length !== n || parts.some((s) => !s))
        throw Error('题解字段错误 ' + parts[0] + ' ' + parts.length + '/' + n + ' ' + line.slice(0, 42))
      return parts
    })
const pickPage = (sid: SourceId, n: number) => {
  if (sid === 'common') return n <= 5 ? 1 : n === 10 ? 3 : 2
  if (sid === 'wps') return n <= 5 ? 1 : n <= 10 ? 2 : n === 11 ? 3 : n === 12 ? 5 : 6
  if (sid === 'embedded') return [4, 9, 14, 19, 24, 28, 34, 39, 51, 61].findIndex((k) => n <= k) + 1
}
function record(
  group: number,
  source: SourceId,
  num: string,
  prefix: string,
  focus: string,
  fields: Field[],
  text: string,
): Origin {
  if (!groups[group].refs.includes(source) || !Number.isInteger(+num))
    throw Error('资料编号不正确 ' + source + num)
  const [reasoning, caution] = text.split('※')
  return {
    group,
    source,
    locator: prefix + ' ' + num,
    focus,
    fields,
    reasoning,
    caution,
    page: pickPage(source, +num),
  }
}
// Original letters/answer keys are never used as the answer to a newly authored variant.
export function mc(group: number, src: SourceId, raw: string): Linked[] {
  const rows = split(raw, 11)
  const prefix = src === 'common' ? '公共基础' : src === 'wps' ? 'WPS 单选' : '单选'
  const parsed = choices(
    groups[group].subject,
    group,
    rows.map((r) => [r[1], ...r.slice(5)].join('|')).join('\n'),
  )
  return parsed.map((q, i) => {
    const [num, , focus, key, reason] = rows[i]
    if (!/^[A-D]$/.test(key)) throw Error('对照选项不正确 ' + num)
    const o = record(group, src, num, prefix, focus, [field('原题选项', key, reason.split('※')[0])], reason)
    return { ...q, id: q.subject + '-' + group + '-' + src + 'c' + num, origin: o }
  })
}
export function gaps(group: number, src: SourceId, raw: string): Linked[] {
  const rows = split(raw, 12)
  const parsed = blanks(group, rows.map((r) => [r[1], ...r.slice(6)].join('|')).join('\n'))
  return parsed.map((q, i) => {
    const [num, , focus, x, y, reason] = rows[i]
    const fields = [x, y].map((s, j) => field('第 ' + (j + 1) + ' 空', s, reason.split('※')[0]))
    return {
      ...q,
      id: 'embedded-' + group + '-f' + num,
      origin: record(group, src, num, '填空', focus, fields, reason),
    }
  })
}
export function fullCase(
  group: number,
  source: SourceId,
  num: string,
  focus: string,
  reason: string,
  pairs: string,
  stem: string,
  code: string,
  program: string,
  raw: string,
  explain: string,
): Linked {
  const q = scenario(group, stem, code, raw, explain)
  const keys = split(pairs, 3).map(([prompt, key, why]) => field(prompt, key, why))
  if (q.fields.length !== 20 || keys.length !== 20) throw Error('综合题空数错误')
  return { ...q, program: program.trim(), origin: record(group, source, num, '综合', focus, keys, reason) }
}
