import { z } from 'zod'
import { topics, syllabusTopics, pad, type Field, type Lab, type Question } from './model'
import { metricNames, type Benchmark } from './compare'

export const volumes = {
  w400: 'WPS 400 题',
  w300: 'WPS 300 题',
  r1: '嵌入式第 1 套',
  r2: '嵌入式第 2 套',
  r3: '嵌入式第 3 套',
  r4: '嵌入式第 4 套',
  r5: '嵌入式第 5 套',
  r6: '嵌入式第 6 套',
  p23: '2023.09 预测',
  p24: '2024.03 预测',
} as const
export type Volume = keyof typeof volumes
const paper: Record<Volume, number> = {
  w400: 400,
  w300: 300,
  r1: 401,
  r2: 402,
  r3: 403,
  r4: 404,
  r5: 405,
  r6: 406,
  p23: 423,
  p24: 424,
}
export const caseNames = [
  '酒店客房指纹锁',
  '机械设备控制器',
  '食堂售饭刷卡机',
  '车载行车记录仪',
  '地铁进出站闸机',
  '电梯群控系统',
]
export type Ref = [Volume, number, number]
export type LocalSource = {
  refs: Ref[]
  bookNote?: string
  context?: string
  pics?: string[]
  review?: string
}
export type LocalItem = Exclude<Question, { kind: 'lab' }> & { personal: LocalSource }
export type Pack = { items: LocalItem[]; checks: Benchmark[]; labs: Lab[] }
export const refLabel = ([v, n, p]: Ref) =>
  volumes[v] +
  ' · ' +
  (v[0] === 'r' ? (n <= 40 ? '单选 ' + n : n === 61 ? '综合题' : '填空 ' + (n - 40)) : '第 ' + n + ' 题') +
  (p ? ' · P' + p : '')
const oneTo = (n: number) => z.number().int().min(1).max(n)
const nonempty = (n: number) => z.string().trim().min(1).max(n)
const book = z.enum(Object.keys(volumes) as [Volume, ...Volume[]])
const topic = z.enum(Object.keys(topics) as [keyof typeof topics, ...(keyof typeof topics)[]])
const figure = nonempty(400000).regex(/^UklGR[A-Za-z0-9+/]+=*$/)
const taskStep = z.union([
  z.tuple([oneTo(30), nonempty(4500), nonempty(6000)]),
  z.tuple([oneTo(30), nonempty(4500), nonempty(6000), figure]),
])
const task = z.strictObject({
  n: oneTo(16),
  topic: z.enum(['word', 'sheet', 'slides']),
  intro: nonempty(1500),
  authored: z.boolean(),
  steps: z.array(taskStep).min(1).max(20),
})
const row = z.strictObject({
  subject: z.enum(['wps', 'embedded']),
  kind: z.enum(['choice', 'fill', 'case']),
  topic,
  stem: nonempty(5000),
  extra: nonempty(8000).optional(),
  context: nonempty(600).optional(),
  review: nonempty(1000).optional(),
  refs: z
    .array(z.tuple([book, oneTo(600), z.number().int().min(0).max(500)]))
    .min(1)
    .max(10),
  explain: nonempty(1800).optional(),
  bookNote: nonempty(2400).optional(),
  steps: z.array(nonempty(600)).length(20).optional(),
  options: z.array(nonempty(800)).length(4).optional(),
  answer: z.number().int().min(0).max(3).optional(),
  solutions: z
    .array(z.array(nonempty(150)).min(1).max(25))
    .max(20)
    .optional(),
  pics: z.array(figure).max(6).optional(),
})
const count = z.number().int().min(0).max(5000000)
const benchmark = z.tuple([
  oneTo(16),
  z.enum(['docx', 'xlsx', 'pptx']),
  z.record(nonempty(48), z.tuple([count, count])),
])
const input = z.strictObject({
  format: z.literal('ncre-companion-1'),
  items: z.array(row).min(1).max(2300),
  labs: z.array(task).max(47).default([]),
  checks: z.array(benchmark).max(48).default([]),
})
export const maxPack = 16 * 1024 * 1024
function invalid(): never {
  throw Error('题库格式或题号不正确，请用配套整理工具重新生成 JSON。')
}
const tag = (v: Volume, n: number) => v + '.' + n

// Every ID is derived from a validated source and sequence. Packs cannot replace built-in questions.
export function parsePack(raw: string): Pack {
  if (!raw || raw.length > maxPack) throw Error('题库文件为空或超过 16 MiB。')
  let data: z.infer<typeof input>
  try {
    data = input.parse(JSON.parse(raw.replace(/^\uFEFF/, '')))
  } catch {
    return invalid()
  }
  const used = new Set<string>()
  const items = data.items.map((q): LocalItem => {
    const [v, n] = q.refs[0]
    if (!syllabusTopics[q.subject].includes(q.topic)) invalid()
    for (const [key, seq] of q.refs) {
      const type = key[0],
        isExam = type === 'r',
        end = isExam ? 61 : key === 'p23' ? 582 : key === 'p24' ? 600 : key === 'w300' ? 300 : 400
      const kind = isExam && seq === 61 ? 'case' : seq <= (isExam ? 40 : 400) ? 'choice' : 'fill'
      if ((type === 'w') !== (q.subject === 'wps') || kind !== q.kind || seq > end || used.has(tag(key, seq)))
        invalid()
      used.add(tag(key, seq))
    }
    const personal = {
      refs: q.refs,
      bookNote: q.bookNote,
      context: q.context,
      pics: q.pics,
      review: q.review,
    }
    const base = {
      id: q.subject + '-' + paper[v] + '-m' + pad(n),
      paper: paper[v],
      subject: q.subject,
      topic: q.topic,
      personal,
      stem: q.stem,
      label: refLabel(q.refs[0]),
      explain: q.explain ?? q.review ?? '本题按资料所列答案核对。',
    }
    if (q.kind === 'choice') {
      if (
        !q.options ||
        new Set(q.options).size !== 4 ||
        q.answer === undefined ||
        q.solutions ||
        q.steps ||
        q.extra
      )
        invalid()
      return { ...base, kind: 'choice', options: q.options, answer: q.answer, points: 1 }
    }
    const size = q.kind === 'case' ? 20 : 2
    const indices = Array.from(q.stem.matchAll(/【(\d+)】/g), (m) => Number(m[1]))
    if (
      !q.solutions ||
      q.solutions.length !== size ||
      q.answer !== undefined ||
      q.options ||
      indices.length !== size ||
      indices.some((val, j) => val !== j + 1)
    )
      invalid()
    const fields = q.solutions.map((answers, j): Field => {
      const mode = answers.every((s) => /^[01]{8}$/.test(s))
        ? 'compact'
        : answers.every((s) => /^0x[0-9a-f]+$/i.test(s))
          ? 'hex'
          : answers.every((s) => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s))
            ? 'number'
            : 'compact'
      return {
        prompt: '第 ' + (j + 1) + ' 空',
        answers,
        mode,
        why: q.steps?.[j] ?? '对应题干【' + (j + 1) + '】。',
      }
    })
    if (q.kind === 'fill') return { ...base, kind: 'fill', fields, points: 2 }
    const name = caseNames[Number(v.slice(1)) - 1]
    return {
      ...base,
      kind: 'case',
      label: volumes[v] + ' · ' + name,
      fields,
      points: 20,
      stem: name + '。阅读任务及寄存器说明，依次完成 20 处填空。',
      code: q.extra || '根据题干及所列条件答题。',
      program: q.stem.replace(/【(\d+)】/g, '{{$1}}'),
    }
  })
  for (const [no, fmt, rules] of data.checks) {
    const key = fmt + no
    if (
      used.has(key) ||
      !Object.keys(rules).length ||
      Object.keys(rules).some((k) => !Object.hasOwn(metricNames[fmt], k))
    )
      invalid()
    used.add(key)
  }
  const labs = data.labs.map(({ n, topic, intro, authored, steps }): Lab => {
    const file = { word: 'WPS.docx', sheet: 'ET.xlsx', slides: 'WPP.pptx' }[topic]
    const id = 'wps-' + (500 + n) + '-local' + topic
    if (
      used.has(id) ||
      (n === 16 && topic === 'word') ||
      !used.has(file.split('.')[1] + n) ||
      steps.some(([value], i) => (i > 0 ? steps[i - 1][0] >= value : value !== 1))
    )
      invalid()
    used.add(id)
    const points = topic === 'slides' ? 20 : 30
    return {
      id,
      subject: 'wps',
      paper: 500 + n,
      kind: 'lab',
      label: '本机第 ' + pad(n) + ' 套 · ' + topics[topic],
      operation: { n, authored },
      file,
      topic,
      points,
      stem: intro,
      explain:
        (authored
          ? '本套未附单独的文字解析，以上提示按题面和参考成品补写。'
          : '步骤提示按本机解析整理，图表和易错公式请对照原卷。') +
        {
          word: '用打印预览核对分节、页码和图文位置。',
          sheet: '改一个输入值检查公式是否联动，核对后撤销更改。',
          slides: '从头试播，检查母版、换片和动画触发顺序。',
        }[topic],
      steps: steps.map(([sourceNo, text, hint, figure], i) => ({
        sourceNo,
        text,
        hint,
        figure,
        points: Math.floor(points / steps.length) + Number(i < points % steps.length),
      })),
    }
  })
  return { items, checks: data.checks, labs }
}
