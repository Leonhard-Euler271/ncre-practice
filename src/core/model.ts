export const subjects = {
  wps: {
    short: '二级 WPS',
    name: 'WPS Office 高级应用与设计',
    level: '二级',
    code: '67',
    year: '2027',
    pattern: '单选 20 分 · 文字 30 分 · 表格 30 分 · 演示 20 分',
    syllabus: 'https://ncre.neea.edu.cn/res/Home/2612/22f3eb0bdf8df1bc29f670fc511f96d7.pdf',
    sample: 'https://ncre.neea.edu.cn/html1/report/2501/86-1.htm',
  },
  embedded: {
    short: '三级 嵌入式',
    name: '嵌入式系统开发技术',
    level: '三级',
    code: '39',
    year: '2025',
    pattern: '单选 40 分 · 填空 40 分 · 综合 20 分',
    syllabus: 'https://ncre.neea.edu.cn/res/Home/2412/6580936ee0c80a8c3f2e4c0f887001a3.pdf',
    sample: 'https://ncre.neea.edu.cn/html1/report/2501/76-1.htm',
  },
} as const
export type Subject = keyof typeof subjects
export const topics = {
  common: '公共基础知识',
  basics: '综合应用基础',
  word: 'WPS 文字',
  sheet: 'WPS 表格',
  slides: 'WPS 演示',
  digital: '系统与数字媒体',
  arm: 'ARM 处理器',
  hardware: '硬件与接口',
  os: '嵌入式软件',
  tools: '开发与调试',
} as const
export type Topic = keyof typeof topics
export type Office = 'word' | 'sheet' | 'slides'
export const syllabusTopics: Record<Subject, Topic[]> = {
  wps: ['common', 'basics', 'word', 'sheet', 'slides'],
  embedded: ['digital', 'arm', 'hardware', 'os', 'tools'],
}
export const kinds = { choice: '单选题', fill: '填空题', case: '综合题', lab: '操作题' }
export type Kind = keyof typeof kinds
type Base = {
  label?: string
  personal?: import('./pack').LocalSource
  origin?: import('../bank/archive/sources').Origin
  id: string
  subject: Subject
  paper: number
  topic: Topic
  stem: string
  explain: string
  points: number
}
export type Choice = Base & {
  kind: 'choice'
  options: string[]
  answer: number
}
export type Field = {
  prompt: string
  answers: string[]
  why: string
  mode?: 'exact' | 'number' | 'hex' | 'insensitive' | 'compact'
}
export type Written = Base & {
  kind: 'fill' | 'case'
  fields: Field[]
  code?: string
  program?: string
}
export type Step = {
  sourceNo?: number
  figure?: string
  text: string
  hint: string
  points: number
  rule?: string
}
export type Lab = Base & {
  operation?: { n: number; authored: boolean }
  kind: 'lab'
  topic: Office
  file: string
  steps: Step[]
}
export type Question = Choice | Written | Lab
export type Paper = { subject: Subject; no: number; title: string; items: Question[] }
export const letters = ['A', 'B', 'C', 'D']
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const pad = (n: number) => String(n).padStart(2, '0')
export const paperLabel = (no: number) => `模拟卷 ${pad(no)}`
export const duration = 120 * 60 * 1000
export const today = (time = Date.now()) => {
  const d = new Date(time)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  return (s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60)
}
