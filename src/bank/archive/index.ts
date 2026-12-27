import { foundation, wpsSample } from './wps-official'
import { wps23 } from './wps-2023'
import { wps24 } from './wps-2024'
import { embeddedSample } from './embedded-official'
import { mechanical } from './embedded-old'
import { extracts } from './embedded-select'
import { archiveWords } from './word'
import { archiveSheets } from './sheet'
import { archiveSlides } from './slides'
import { groups, type Linked, type Origin, sources, evidence, archiveTypes } from './sources'
import { accepts } from '../../core/grading'
import { type Subject, type Lab } from '../../core/model'

export const archiveLabs: (Lab & { origin: Origin })[] = archiveSheets.flatMap((sheet, i) =>
  [archiveWords[i], sheet, archiveSlides[i]].filter(Boolean),
)
const all = [
  ...foundation,
  ...wpsSample,
  ...embeddedSample,
  ...mechanical,
  ...wps23,
  ...wps24,
  ...extracts,
  ...archiveLabs,
]
const order = [101, 128, 127, 126, 125, 105, 124, 104, 123, 122, 121, 102, 103, 108, 107, 106]
export const collections = order.map((id) => ({
  id,
  ...groups[id],
  items: all.filter((q) => q.origin.group === id),
}))
export type Collection = (typeof collections)[number]
export function groupType(g: Collection) {
  const types = new Set(g.items.map((q) => evidence(q.origin)))
  return types.size > 1 ? '回忆与讲解' : archiveTypes[g.type]
}
export const archive: Linked[] = collections.flatMap((g) => g.items)
export const archiveOf = (sub: Subject) => archive.filter((q) => q.subject === sub)
export const fromGroup = (id: number) => collections.find((g) => g.id === id)
export const archiveLink = (q: Linked) => '#archive/' + q.origin.group + '-' + q.id
export const sheetMatch = (o: Origin, values: string[]) =>
  o.fields.map(
    (f, i) =>
      accepts(f, values[i] ?? '') ||
      (o.source === 'embedded' &&
        o.locator === '填空 41' &&
        accepts(o.fields[1], values[0] ?? '') &&
        accepts(o.fields[0], values[1] ?? '')),
  )
export const sourceMode = (o: Origin) =>
  o.steps
    ? '官方任务 · 本站步骤'
    : !o.fields.length
      ? '主题导读'
      : ['e7', 'e7b', 'e5'].includes(o.source)
        ? '本站推导'
        : 'pdf' in sources[o.source]
          ? '官方参考答案'
          : '题源所列答案'
export const archiveKey = (q: Lab, done = false) => {
  if (!q.origin?.set || (done && q.topic !== 'sheet')) throw Error('缺少专题素材')
  return (
    'archive/' +
    String(q.origin.set).padStart(2, '0') +
    '/' +
    (done ? 'example' : 'start') +
    '.' +
    q.file.split('.').at(-1)
  )
}
