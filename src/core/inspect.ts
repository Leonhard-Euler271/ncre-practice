import { strFromU8, unzipSync } from 'fflate'
import type { Lab } from './model'
import { projects } from '../bank/labs'

/** Examine selected XML parts only. Never open links, execute formulas, or keep the file. */
type Root = Document | Element
const many = (node: Root | undefined, name: string): Element[] =>
  node ? Array.from(node.getElementsByTagNameNS('*', name)) : []
const one = (node: Root | undefined, name: string) => many(node, name)[0] as Element | undefined
const attr = (node: Element | undefined, key: string) =>
  Array.from(node?.attributes ?? []).find((a) => a.localName === key)?.value ?? ''
const val = (node: Element | undefined) => attr(node, 'val')
const enabled = (node: Element | undefined) => !!node && !['0', 'off', 'false'].includes(val(node))
const content = (node: Root | undefined) =>
  many(node, 't')
    .map((t) => t.textContent || '')
    .join('')
    .trim()
const projectError = () => Error('文件内容与本题不符。请确认使用了本卷素材，并保留原始数据和各节标题。')
type Parts = ReturnType<typeof parseParts>
const mib = 1024 * 1024
export const maxFileBytes = 10 * mib

function parseParts(raw: Uint8Array) {
  if (raw.length > maxFileBytes) throw Error('文件超过 10 MiB。请压缩图片，或使用手动核对。')
  let expanded = 0,
    count = 0
  const wanted =
    /^(?:word\/(?:document|styles|header\d+|footer\d+)|xl\/(?:workbook|styles|sharedStrings|worksheets\/sheet\d+)|ppt\/(?:presentation|slides\/slide\d+|notesSlides\/notesSlide\d+))\.xml$|^(?:ppt\/(?:_rels\/presentation|slides\/_rels\/slide\d+)|xl\/_rels\/workbook)\.xml\.rels$/
  const files = unzipSync(raw, {
    filter: (file) => {
      if (++count > 1800) throw Error('文件条目过多，请选择较小的练习文件。')
      if (!wanted.test(file.name)) return false
      expanded += file.originalSize
      if (file.originalSize > 4 * mib || expanded > 16 * mib) throw Error('文档内容过大，请使用手动核对。')
      return true
    },
  })
  const cache = new Map<string, Document>()
  const read = (name: string) => {
    if (!Object.hasOwn(files, name)) return
    if (!cache.has(name)) {
      const xml = strFromU8(files[name])
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('此 XML 格式不支持检查。')
      const doc = new DOMParser().parseFromString(xml, 'application/xml')
      if (doc.getElementsByTagName('parsererror').length)
        throw Error('文件内部格式异常，请另存为标准 Office 格式。')
      cache.set(name, doc)
    }
    return cache.get(name)
  }
  const find = (pattern: RegExp) =>
    Object.keys(files)
      .filter((k) => pattern.test(k))
      .map((k) => read(k)!)
  const resolve = (file: string, rid: string) => {
    const slash = file.lastIndexOf('/')
    const dir = file.slice(0, slash + 1)
    const rel = read(dir + '_rels/' + file.slice(slash + 1) + '.rels')
    if (!rid || !rel) return ''
    const selected = many(rel, 'Relationship').find(
      (node) => attr(node, 'Id') === rid && attr(node, 'TargetMode') !== 'External',
    )
    const target = attr(selected, 'Target')
    if (!target || target.includes(':')) return ''
    // Normalize package-internal relative paths without fetching them.
    const out: string[] = []
    for (const seg of (target.startsWith('/') ? target : dir + target).split('/')) {
      if (seg === '..') out.pop()
      else if (seg && seg !== '.') out.push(seg)
    }
    return out.join('/')
  }
  return { read, find, resolve }
}
function wordChecks(parts: Parts, lab: Lab) {
  const p = projects[lab.paper - 1],
    d = parts.read('word/document.xml')
  if (!d || !content(d).includes(p.table[1][0]) || !content(d).includes(p.sections[0][0]))
    throw projectError()
  const paras = many(d, 'p')
  const title = paras.find((a) => content(a) === p.word)
  const heads = p.sections.map(([h]) => [...paras].reverse().find((a) => content(a) === h))
  const headingStyles = many(parts.read('word/styles.xml'), 'style')
    .filter((s) => /^(heading\s*1|标题\s*1)$/i.test(val(one(s, 'name'))))
    .map((s) => attr(s, 'styleId'))
  const bold = (node: Root | undefined) => {
    const runs = many(node, 'r').filter((r) => content(r))
    return runs.length > 0 && runs.every((r) => enabled(one(r, 'b')))
  }
  const section = many(d, 'sectPr').at(-1)
  const size = one(section, 'pgSz'),
    mg = one(section, 'pgMar')
  const cm = (v: string, n: number) => Math.abs((Number(v) * 2.54) / 1440 - n) < 0.035
  const first = one(one(d, 'tbl'), 'tr')
  const cap = paras.find((a) => content(a).replace(/\s/g, '') === '表1分区清单')
  const line = one(paras[paras.indexOf(heads[1]!) + 1], 'spacing')
  const shade = many(first, 'tc')
  const keep = (n: Element | undefined) =>
    enabled(one(n, 'keepNext')) ||
    enabled(
      one(
        many(parts.read('word/styles.xml'), 'style').find(
          (s) => attr(s, 'styleId') === val(one(n, 'pStyle')),
        ),
        'keepNext',
      ),
    )
  const footer = parts.find(/^word\/footer\d+\.xml$/)
  return {
    heading: !!title && val(one(title, 'jc')) === 'center' && bold(title),
    styles: heads.every((h) => ['Heading1', '1', ...headingStyles].includes(val(one(h, 'pStyle')))),
    replace: !content(d).includes(p.old) && content(d).split(p.replacement).length >= 3,
    margins:
      cm(attr(size, 'w'), 21) &&
      cm(attr(size, 'h'), 29.7) &&
      ['top', 'bottom', 'left', 'right'].every((k, j) => cm(attr(mg, k), p.margin[Math.floor(j / 2)])),
    header: parts.find(/^word\/header\d+\.xml$/).some((h) => content(h).includes(p.event)),
    page: footer.some(
      (f) =>
        /\bPAGE\b/i.test(
          many(f, 'instrText')
            .map((n) => n.textContent)
            .join(' '),
        ) || many(f, 'fldSimple').some((n) => /\bPAGE\b/i.test(attr(n, 'instr'))),
    ),
    tableHeader: enabled(one(first, 'tblHeader')) && bold(first),
    keep: keep(heads[1]),
    caption: !!cap && val(one(cap, 'jc')) === 'center' && keep(cap),
    shade:
      bold(first) &&
      shade.length > 0 &&
      shade.every((c) => !['', 'auto', 'FFFFFF'].includes(attr(one(c, 'shd'), 'fill'))),
    break: enabled(one(heads[2], 'pageBreakBefore')),
    lines:
      attr(line, 'line') === '360' &&
      ['auto', ''].includes(attr(line, 'lineRule')) &&
      attr(line, 'after') === '120',
  }
}
export function canonicalFormula(formula: string) {
  // Compare only the supported syntax, and preserve literals and absolute references.
  return formula
    .replace(/^=/, '')
    .split(/("(?:[^"]|"")*")/g)
    .map((s, i) =>
      i % 2
        ? s
        : s
            .replace(/\s/g, '')
            .replace(/'参数'!/g, '参数!')
            .toUpperCase()
            .replace(/_XLFN\./g, '')
            .replace(/RANK\.EQ\(/g, 'RANK(')
            .replace(/,FALSE\(\)\)$/g, ',0)')
            .replace(/,FALSE\)$/g, ',0)'),
    )
    .join('')
}
export function formulaAt(formula: string, row: number) {
  return formula.replace(/(\$?[A-Z]+)2\b/g, (_, col: string) => col + row)
}
function sheetChecks(parts: Parts, lab: Lab) {
  const p = projects[lab.paper - 1],
    wb = 'xl/workbook.xml'
  const info = many(parts.read(wb), 'sheet').find((s) => attr(s, 'name') === '明细')
  const sheet = parts.read(parts.resolve(wb, attr(info, 'id')))
  const sourceInfo = many(parts.read(wb), 'sheet').find((s) => attr(s, 'name') === '参数')
  const source = parts.read(parts.resolve(wb, attr(sourceInfo, 'id')))
  const cells = (doc?: Document) => new Map(many(doc, 'c').map((c) => [attr(c, 'r'), c]))
  const all = cells(sheet),
    params = cells(source)
  const strings = many(parts.read('xl/sharedStrings.xml'), 'si').map(content)
  const readCell = (c?: Element) => {
    const v = one(c, 'v')?.textContent ?? ''
    return attr(c, 't') === 's' ? strings[Number(v)] : attr(c, 't') === 'inlineStr' ? content(c) : v
  }
  if (
    !sheet ||
    readCell(all.get('B1')) !== p.headers[1] ||
    readCell(all.get('B2')) !== p.data[0][0] ||
    readCell(all.get('C2')) !== p.data[0][1]
  )
    throw projectError()
  // A correct-looking formula produces a misleading result if its inputs have been changed.
  const unchanged = (grid: Map<string, Element>, start: string, rows: (string | number)[][]) =>
    rows.every((row, i) =>
      row.every((value, j) => {
        const cell = grid.get(String.fromCharCode(start.charCodeAt(0) + j) + (i + 2))
        const raw = readCell(cell)
        return typeof value === 'number' ? !!raw && Number(raw) === value : raw === value
      }),
    )
  if (!source || !unchanged(params, 'A', p.params) || !unchanged(all, 'B', p.data))
    throw Error('“参数”或“明细”表的原始数据有变化。请先还原数值和行序，或对照参考文件手动核对。')
  const shared = new Map<string, string>()
  for (const f of many(sheet, 'f')) {
    if (
      attr(f, 't') === 'shared' &&
      f.textContent &&
      /^([FG])2$/.test(attr(f.parentElement ?? undefined, 'r'))
    )
      shared.set(attr(f, 'si'), f.textContent)
  }
  const matches = (cell: string, expected: string, row = 2) => {
    const f = one(all.get(cell), 'f')
    if (!f) return false
    const text =
      f.textContent || (attr(f, 't') === 'shared' ? formulaAt(shared.get(attr(f, 'si')) ?? '', row) : '')
    return canonicalFormula(text) === canonicalFormula(expected)
  }
  const rows = Array.from({ length: 12 }, (_, i) => i + 2)
  const styles = parts.read('xl/styles.xml')
  const xfs = many(one(styles, 'cellXfs'), 'xf')
  const fmts = new Map(many(styles, 'numFmt').map((f) => [attr(f, 'numFmtId'), attr(f, 'formatCode')]))
  const format = (ref: string) => {
    const id = attr(xfs[Number(attr(all.get(ref), 's'))], 'numFmtId')
    const preset: Record<string, string> = { '2': '0.00', '4': '#,##0.00', '10': '0.00%' }
    const code = (fmts.get(id) ?? preset[id] ?? '').split(';')[0]
    return lab.paper === 5
      ? /0\.00%(?!0)/.test(code)
      : new RegExp('0\\.' + (lab.paper === 6 ? '0' : '00') + '(?![0#%])').test(code) && !code.includes('%')
  }
  const pane = one(sheet, 'pane')
  const freeze = attr(pane, 'state').startsWith('frozen') && Number(attr(pane, 'ySplit')) === 1
  const ops = lab.paper === 4 ? ['greaterThanOrEqual', '20'] : ['lessThan', '60']
  return {
    fx0: rows.every((n) => matches('F' + n, formulaAt(p.fx[0], n), n)),
    fx1: rows.every((n) => matches('G' + n, formulaAt(p.fx[1], n), n)),
    fx2: matches('J2', p.fx[2]),
    fx3: matches('J3', p.fx[3]),
    fx4: matches('J4', p.fx[4]),
    fmt: rows.every((n) => format('F' + n)) && (lab.paper !== 5 || format('J2')),
    freeze: freeze && !Number(attr(pane, 'xSplit')),
    freezeBoth: freeze && Number(attr(pane, 'xSplit')) === 1,
    filter: attr(one(sheet, 'autoFilter'), 'ref').replace(/\$/g, '') === 'A1:G13',
    valid: many(sheet, 'dataValidation').some(
      (d) =>
        attr(d, 'type') === 'list' &&
        attr(d, 'sqref').replace(/\$/g, '') === 'C2:C13' &&
        /^(?:"A,B,C"|(?:'参数'|参数)!\$?A\$?2:\$?A\$?4)$/.test(one(d, 'formula1')?.textContent ?? ''),
    ),
    cf: many(sheet, 'conditionalFormatting').some(
      (c) =>
        attr(c, 'sqref').replace(/\$/g, '') === 'F2:F13' &&
        many(c, 'cfRule').some(
          (rule) => attr(rule, 'operator') === ops[0] && one(rule, 'formula')?.textContent === ops[1],
        ),
    ),
  }
}

function deckChecks(parts: Parts, lab: Lab) {
  const p = projects[lab.paper - 1]
  const file = 'ppt/presentation.xml'
  const list = many(parts.read(file), 'sldId').map((n) => {
    const rid =
      Array.from(n.attributes).find((a) => a.localName === 'id' && a.namespaceURI?.endsWith('/relationships'))
        ?.value ?? ''
    const path = parts.resolve(file, rid)
    const root = parts.read(path)
    const shapes = many(root, 'sp')
    const heading = shapes.find((s) => ['title', 'ctrTitle'].includes(attr(one(s, 'ph'), 'type')))
    return { path, root, shapes, heading, text: content(root) }
  })
  if (!list.length || !list.some((s) => s.text.includes(p.sections[0][0]))) throw projectError()
  const page = list[1],
    rest = list.slice(1, 5)
  const body = page?.shapes.find((s) => content(s).includes(p.sections[0][1].slice(0, 5)))
  const notePath = page?.path.replace('slides/', 'slides/_rels/') + '.rels'
  const note = many(parts.read(notePath), 'Relationship').find((r) => attr(r, 'Type').endsWith('/notesSlide'))
  const x = (s: Element | undefined) => attr(one(one(s, 'xfrm'), 'off'), 'x')
  const textProperties = (s: Element | undefined, test: (node: Element | undefined) => boolean) => {
    const runs = many(s, 'r').filter((r) => content(r))
    return !!runs.length && runs.every((r) => test(one(r, 'rPr')))
  }
  const title = (s: typeof page | undefined, what: string) =>
    !!s && (s.heading ? content(s.heading) === what : s.shapes.some((t) => content(t) === what))
  return {
    cover: title(list[0], p.slide),
    order: p.sections.every(([h], i) => title(list[i + 1], h)),
    ending: list.length === 5 && title(list[4], p.last),
    note: !!note && content(parts.read(parts.resolve(page.path, attr(note, 'Id')))).includes(p.note),
    left: !!x(page?.heading) && !!x(body) && Math.abs(Number(x(page?.heading)) - Number(x(body))) < 16000,
    shape: !!page?.shapes.some(
      (s) => content(s) === '复测优先' && attr(one(s, 'prstGeom'), 'prst') === 'roundRect',
    ),
    title32: textProperties(
      page?.heading,
      (r) => attr(r, 'sz') === '3200' && ['1', 'true'].includes(attr(r, 'b')),
    ),
    table: many(page?.root, 'tbl').some(
      (table) => many(table, 'tc').map(content).join(',') === '岗位,班次,导览,18,登记,12',
    ),
    body20: textProperties(body, (r) => attr(r, 'sz') === '2000') && attr(one(body, 'pPr'), 'algn') === 'l',
    link: !!page?.shapes.some(
      (s) =>
        content(s).includes('查看结语') &&
        many(s, 'hlinkClick').some(
          (link) => !!list[4] && parts.resolve(page.path, attr(link, 'id')) === list[4].path,
        ),
    ),
    fade: rest.length === 4 && rest.every((s) => !!one(one(s.root, 'transition'), 'fade')),
  }
}
// Compare the original cells and every row of each formula column with the bundled guide.
// We don't evaluate formulas, rely on cached results, or follow external workbook links.
function archiveSheetChecks(parts: Parts, reference: Uint8Array, lab: Lab) {
  const read = (src: Parts) => {
    const path = 'xl/workbook.xml'
    const inf = many(src.read(path), 'sheet')
    const value = (node?: Element) =>
      many(node, 't')
        .map((t) => t.textContent ?? '')
        .join('')
    const strings = many(src.read('xl/sharedStrings.xml'), 'si').map(value)
    const cell = (c: Element) => {
      const v = one(c, 'v')?.textContent ?? ''
      return attr(c, 't') === 's' ? strings[+v] : attr(c, 't') === 'inlineStr' ? value(c) : v
    }
    const grid = (name: string) => {
      const info = inf.find((s) => attr(s, 'name') === name)
      if (!info) return
      const sheet = src.read(src.resolve(path, attr(info, 'id')))
      const all = new Map<string, { raw: string; formula: string }>()
      const shared = new Map<string, { prefix: string; formula: string }>()
      for (const c of many(sheet, 'c')) {
        const f = one(c, 'f'),
          ref = attr(c, 'r')
        if (f && attr(f, 't') === 'shared' && f.textContent && /^[A-I]2$/.test(ref))
          shared.set(attr(f, 'si'), { prefix: ref[0], formula: f.textContent })
      }
      for (const c of many(sheet, 'c')) {
        const f = one(c, 'f'),
          ref = attr(c, 'r')
        const root = f && attr(f, 't') === 'shared' && shared.get(attr(f, 'si'))
        const formula = f
          ? f.textContent ||
            (root && root.prefix === ref[0] ? formulaAt(root.formula, Number(ref.slice(1))) : '')
          : ''
        all.set(ref, { raw: cell(c), formula })
      }
      return all
    }
    return { main: grid('明细'), source: grid('参数') }
  }
  const actual = read(parts),
    expected = read(parseParts(reference))
  if (!expected.main || !actual.main) throw projectError()
  for (const name of ['main', 'source'] as const) {
    const src = expected[name]
    if (!src) continue
    const sheet = actual[name]
    if (!sheet) throw projectError()
    for (const [ref, cell] of src) {
      if (cell.formula || !cell.raw) continue
      const input = sheet.get(ref)
      if (!input || input.formula) throw projectError()
      const decimal = (v: string) => v !== '' && /^-?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(v)
      if (
        cell.raw !== input.raw &&
        (!decimal(input.raw) || !decimal(cell.raw) || Math.abs(+cell.raw - +input.raw) > 1e-10)
      )
        throw projectError()
    }
  }
  const checks: Record<string, boolean> = {}
  for (const { rule } of lab.steps)
    if (rule) {
      checks[rule] = Array.from({ length: 8 }, (_, i) => rule + (i + 2)).every((ref) => {
        const match = expected.main!.get(ref)?.formula
        const formula = actual.main!.get(ref)?.formula
        return !!match && !!formula && canonicalFormula(match) === canonicalFormula(formula)
      })
    }
  return checks
}
export function inspect(raw: Uint8Array, lab: Lab, reference?: Uint8Array): Record<string, boolean> {
  let parts: Parts
  try {
    parts = parseParts(raw)
  } catch (e) {
    if (e instanceof Error && /[一-龥]/.test(e.message)) throw e
    throw Error('无法识别此文件。请另存为未加密的 ' + lab.file.split('.').pop() + ' 格式后再试。')
  }
  if (lab.origin && !lab.steps.some((s) => s.rule)) return {}
  if (lab.origin && !reference) throw Error('未载入公式参考，请手动核对。')
  const checks: Record<string, boolean> = lab.origin
    ? archiveSheetChecks(parts, reference!, lab)
    : lab.topic === 'word'
      ? wordChecks(parts, lab)
      : lab.topic === 'sheet'
        ? sheetChecks(parts, lab)
        : deckChecks(parts, lab)
  return Object.fromEntries(
    lab.steps.flatMap((s, i) => (s.rule ? [[String(i), checks[s.rule] === true]] : [])),
  )
}
