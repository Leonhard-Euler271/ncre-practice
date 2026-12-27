import { zipSync, unzipSync, strFromU8 } from 'fflate'
import { type Subject, type Question, type Lab, kinds, topics, subjects, pad, today } from './model'
import { answerText } from './grading'
import type { Course } from './state'
import { archiveKey } from '../bank/archive'
import { sourceLabel, sourceURL, sheetsAnswer, groups } from '../bank/archive/sources'
import { materialKey } from '../bank/labs'

export function download(name: string, bytes: string | Uint8Array, type = 'application/octet-stream') {
  const part = typeof bytes === 'string' ? bytes : new Uint8Array(bytes).buffer
  const href = URL.createObjectURL(new Blob([part], { type }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}

let packed: ReturnType<typeof unzipSync> | undefined
export function material(q: Lab, done: boolean) {
  if (q.operation) throw Error('请从本机考生文件夹中取用练习素材。')
  if (!packed) {
    const data = document.getElementById('materials')!.textContent!.trim()
    packed = unzipSync(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)))
  }
  const manifest = JSON.parse(strFromU8(packed['index.json']))
  const entries = manifest[q.origin ? archiveKey(q, done) : materialKey(q.paper, q.topic, done)] as Record<
    string,
    string
  >
  const parts = Object.fromEntries(Object.entries(entries).map(([name, id]) => [name, packed![id]]))
  return zipSync(parts, { level: 4, mtime: new Date(2026, 0, 1) })
}
export function downloadLab(q: Lab, done: boolean) {
  download((done ? (q.origin ? '公式参考-' : '参考-') : '') + q.file, material(q, done))
}
export function labsZip(qs: Question[], name: string) {
  const files: Record<string, Uint8Array> = {}
  for (const q of qs) if (q.kind === 'lab' && !q.operation) files[q.file] = material(q, false)
  download(name + '.zip', zipSync(files, { level: 0 }), 'application/zip')
}
export function saveText(filename: string, value: string) {
  download(filename, '\ufeff' + value, 'text/plain;charset=utf-8')
}
export function csvCell(value: string) {
  // Keep untrusted notes from becoming formulas in spreadsheet applications.
  const safe = /^[\s\uFEFF]*[+=@\-＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value
  return '"' + safe.replace(/"/g, '""') + '"'
}
export function reviewExport(
  subject: Subject,
  qs: Question[],
  c: Course,
  format: 'csv' | 'md',
  label: string,
) {
  const name = `${subjects[subject].short}-${label}-${today()}`
  const rows = qs.map((q) => [
    q.origin ? groups[q.origin.group].date + ' · ' + q.origin.focus : (q.label ?? '卷 ' + pad(q.paper)),
    topics[q.topic],
    kinds[q.kind],
    q.stem,
    q.kind === 'choice'
      ? q.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n')
      : q.kind === 'case'
        ? [q.code, q.program].filter(Boolean).join('\n\n')
        : '',
    answerText(q),
    q.explain,
    c.notes[q.id] || '',
    c.stars.includes(q.id) ? '是' : '否',
    q.origin ? sourceLabel(q.origin) : '',
    q.origin ? sourceURL(q.origin) : '',
    q.origin
      ? [
          sheetsAnswer(q.origin),
          q.origin.reasoning,
          q.origin.caution,
          ...(q.origin.steps ?? []),
          ...(q.kind === 'case'
            ? q.origin.fields.map((f, i) => '（' + (i + 1) + '）' + f.prompt + ' ' + f.why)
            : []),
        ]
          .filter(Boolean)
          .join('\n')
      : '',
  ])
  if (format === 'csv') {
    const head = [
      '卷号或题源',
      '专题',
      '题型',
      '题干',
      '选项或材料',
      '答案与步骤',
      '解析',
      '笔记',
      '已收藏',
      '原题定位',
      '来源链接',
      '对照答案与说明',
    ]
    const csv = [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
    download(name + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8')
  } else {
    const sections = rows.map(
      ([paper, topic, kind, stem, opts, answer, explain, note, , locator, url, reason], i) => {
        const safe = (s: string) =>
          s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '  \n')
        return `## ${i + 1} · ${topic} · ${kind} · ${paper}\n\n${safe(stem)}\n\n${opts ? safe(opts) + '\n\n' : ''}**参考答案**\n\n${safe(answer)}\n\n**解析**\n\n${safe(explain)}\n\n${url ? '**来源对照** [' + safe(locator) + '](' + url + ')\n\n' + safe(reason) + '\n\n' : ''}**我的笔记**\n\n${safe(note) || '（空）'}\n`
      },
    )
    saveText(name + '.md', '# ' + name + '\n\n' + sections.join('\n---\n\n'))
  }
}
