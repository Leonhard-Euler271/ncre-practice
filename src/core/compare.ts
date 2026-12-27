import { strFromU8, unzipSync } from 'fflate'
import names from '../bank/metrics.json' with { type: 'json' }
export type OfficeFormat = keyof typeof names
export type Counters = Record<string, number>
export type Comparison = Record<string, [number, number]>
export type Benchmark = [number, OfficeFormat, Comparison]
export const metricNames: Record<OfficeFormat, Record<string, string>> = names
export const formats: OfficeFormat[] = ['docx', 'xlsx', 'pptx']
export const officeLabel = { docx: '文字', xlsx: '表格', pptx: '演示' }
const roots = {
  docx: /^word\/document\.xml$/,
  xlsx: /^xl\/(?:worksheets\/sheet\d+|pivotTables\/pivotTable\d+|charts\/chart\d+)\.xml$/,
  pptx: /^ppt\/(?:presentation|slides\/slide\d+|slideMasters\/slideMaster\d+|slideLayouts\/slideLayout\d+|charts\/chart\d+)\.xml$/,
}
const MiB = 1024 * 1024
export const limit = 32 * MiB
// Count only specified XML elements. No text, images, macros, external links or cell contents are retained.
export function indicators(data: Uint8Array, format: OfficeFormat): Counters {
  if (data.byteLength > limit) throw Error('文件超过 32 MiB，请先压缩图片或进行人工核对。')
  const counts: Counters = Object.fromEntries(Object.keys(metricNames[format]).map((k) => [k, 0]))
  let expanded = 0,
    entries = 0
  const files = unzipSync(data, {
    filter: (f) => {
      if (++entries > 3500) throw Error('文件条目过多。')
      if (!roots[format].test(f.name)) return false
      expanded += f.originalSize
      if (expanded > 48 * MiB || f.originalSize > 24 * MiB) throw Error('文档解压后过大，请改用人工核对。')
      return true
    },
  })
  if (!Object.keys(files).length) throw Error('找不到正文，请确认选择的是未加密的 .' + format + ' 文件。')
  for (const bytes of Object.values(files)) {
    const text = strFromU8(bytes)
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('此 XML 格式不支持检查。')
    for (const m of text.matchAll(/<(?:[A-Za-z0-9_-]+:)?([A-Za-z][A-Za-z0-9_-]*)(?=[\s/>])/g)) {
      if (Object.hasOwn(counts, m[1])) counts[m[1]]++
    }
  }
  return counts
}
export async function inspectFile(file: File, fmt: OfficeFormat) {
  if (!file.name.toLowerCase().endsWith('.' + fmt)) throw Error('请选择 .' + fmt + ' 格式的文件。')
  if (file.size > limit) throw Error('文件超过 32 MiB，请改用人工核对。')
  try {
    return indicators(new Uint8Array(await file.arrayBuffer()), fmt)
  } catch (e) {
    throw e instanceof Error && /[\u4e00-\u9fa5]/.test(e.message)
      ? e
      : Error('读不到文件内容，请先另存为标准、未加密的 Office 文件。')
  }
}
