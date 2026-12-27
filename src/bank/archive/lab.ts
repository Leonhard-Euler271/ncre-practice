import { pad, type Office, type Lab } from '../../core/model'
import { extensions } from '../labs'
import { groups, type SourceId, type Origin } from './sources'
import { walkthrough } from './wps-guide'
const category = { word: '文字', sheet: '表格', slides: '演示' }
const groupIds = [0, 101, 121, 121, 121, 121, 121, 122, 123, 123, 123, 124, 124, 125, 126, 127, 128]
export function lab(
  topic: Office,
  n: number,
  focus: string,
  reasoning: string,
  stem: string,
  raw: string,
  explain: string,
  ref?: SourceId,
): Lab & { origin: Origin } {
  const group = groupIds[n]
  const k = ['word', 'sheet', 'slides'].indexOf(topic)
  const source = ref ?? (n === 1 ? 'wps' : n === 15 ? 'lecture' : n === 16 ? 'recall26' : 'series')
  const locator =
    category[topic] + (n === 1 ? ' ' + (11 + k) : n === 16 ? ' · 考后节选' : ' · 第 ' + n + ' 组')
  const points = topic === 'slides' ? 20 : 30
  const steps = raw
    .trim()
    .split('\n')
    .map((line, i) => {
      const [text, hint, rule, ...extra] = line.split('|').map((x) => x.trim())
      if (!hint || !text || extra.length || (rule && topic !== 'sheet'))
        throw Error('操作题格式 ' + topic + n)
      return { text, hint, rule, points: points === 20 ? 5 : [8, 8, 8, 6][i] }
    })
  if (!groups[group]?.refs.includes(source) || steps.length !== 4)
    throw Error('操作题来源或步骤数 ' + topic + n)
  const origin: Origin = {
    group,
    source,
    focus,
    locator,
    reasoning,
    fields: [],
    set: n,
    page: n === 1 ? [3, 5, 6][k] : undefined,
    part: source === 'series' ? (n - 1) * 3 + k + 1 : undefined,
    steps: n === 1 ? walkthrough[topic] : undefined,
  }
  return {
    id: 'wps-' + group + '-' + topic + n,
    subject: 'wps',
    topic,
    paper: group,
    kind: 'lab',
    origin,
    stem,
    steps,
    explain,
    points,
    file: '专题' + pad(n) + '-' + focus.replace(/[\\/:?"*<>| ]/g, '') + '.' + extensions[topic],
  }
}
