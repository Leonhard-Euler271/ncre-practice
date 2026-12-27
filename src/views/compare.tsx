import { useRef, useState } from 'preact/hooks'
import { FileCheck2, Files, Upload } from 'lucide-preact'
import { library } from '../bank/personal'
import {
  formats,
  metricNames,
  officeLabel,
  inspectFile,
  type OfficeFormat,
  type Counters,
} from '../core/compare'
import { pad } from '../core/model'

export function Compare({ no = 0, preferred }: { no?: number; preferred?: OfficeFormat }) {
  const [n, setN] = useState(no || library.checks[0]?.[0] || 0)
  const [fmt, format] = useState<OfficeFormat>(preferred ?? (no === 16 ? 'xlsx' : 'docx'))
  const [saved, save] = useState(true)
  const hasRef = library.checks.length > 0
  const choices =
    hasRef && saved
      ? formats.filter((ext) => library.checks.some(([id, f]) => id === n && f === ext))
      : formats
  const type = choices.includes(fmt) ? fmt : (choices[0] ?? 'docx')
  return (
    <section class="card file-compare">
      <div class="align gap10">
        <Files size={21} class="blue-text" />
        <h2>上机文件对照</h2>
      </div>
      <p>比较文档结构，定位可能遗漏的步骤。文件只在当前页面读取，不会上传或保存。</p>
      <div class="l-tabs">
        {hasRef && (
          <select
            aria-label="参考文件来源"
            value={saved ? 'local' : 'manual'}
            onChange={(e) => save(e.currentTarget.value === 'local')}
          >
            <option value="local">用本机参考数据</option>
            <option value="manual">自行选择参考文件</option>
          </select>
        )}
        {hasRef && saved && !no && (
          <select aria-label="选择上机套号" value={n} onChange={(e) => setN(Number(e.currentTarget.value))}>
            {[...new Set(library.checks.map(([i]) => i))].map((i) => (
              <option value={i}>第 {pad(i)} 套</option>
            ))}
          </select>
        )}
        {choices
          .filter((v) => !preferred || v === preferred)
          .map((ext) => (
            <button aria-pressed={type === ext} onClick={() => format(ext)}>
              {officeLabel[ext]}
            </button>
          ))}
      </div>
      <FilesForm key={n + type + String(saved)} fmt={type} n={saved ? n : 0} />
    </section>
  )
}
function FilesForm({ fmt, n }: { fmt: OfficeFormat; n: number }) {
  const reference = library.checks.find(([i, f]) => i === n && f === fmt)?.[2]
  const [results, set] = useState<Record<string, { name: string; values: Counters }>>({})
  const [busy, working] = useState('')
  const [error, fail] = useState('')
  const ref = useRef<Record<string, HTMLInputElement | null>>({})
  const names = metricNames[fmt]
  const compare = results.mine && (reference || results.example)
  const rows = compare
    ? Object.keys(names)
        .flatMap((k) => {
          if (reference && !Object.hasOwn(reference, k)) return []
          const [initial, target] = reference ? reference[k] : [0, results.example.values[k]]
          const mine = results.mine.values[k]
          return !reference && target === 0 && mine === 0
            ? []
            : [{ k, initial, target, mine, same: target === mine }]
        })
        .sort((a, b) => Number(a.same) - Number(b.same))
    : []
  async function read(id: string, f: File) {
    fail('')
    working(id)
    set((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id)))
    try {
      const values = await inspectFile(f, fmt)
      set((prev) => ({ ...prev, [id]: { name: f.name, values } }))
    } catch (e) {
      fail((e as Error).message)
    } finally {
      working('')
    }
  }
  return (
    <>
      <div class="l-upload">
        {(!reference ? ['example', 'mine'] : ['mine']).map((id) => (
          <div>
            <input
              hidden
              type="file"
              accept={'.' + fmt}
              aria-label={id === 'mine' ? '选择我的作业' : '选择参考文件'}
              ref={(el) => {
                ref.current[id] = el
              }}
              onChange={(e) => {
                const f = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (f) void read(id, f)
              }}
            />
            <button class="btn outline" disabled={!!busy} onClick={() => ref.current[id]?.click()}>
              {results[id] ? <FileCheck2 size={17} /> : <Upload size={16} />}
              {busy === id ? '读取中…' : id === 'mine' ? '选择我的作业' : '选择参考文件'} · {fmt}
            </button>
            {results[id] && <small>{results[id].name}</small>}
          </div>
        ))}
      </div>
      {error && (
        <div class="l-warning" role="alert">
          {error}
        </div>
      )}
      {compare && (
        <div aria-live="polite">
          <h3>
            共对照 {rows.length} 项 · {rows.filter((r) => !r.same).length} 项数量不同
          </h3>
          {rows.length > 0 && (
            <table class="l-compare-table">
              <thead>
                <tr>
                  <th>结构项</th>
                  {reference && <th>起始</th>}
                  <th>我的</th>
                  <th>参考</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr class={r.same ? '' : 'diff'}>
                    <th>
                      {names[r.k]}
                      {!r.same && <small> 有差异</small>}
                    </th>
                    {reference && <td>{r.initial}</td>}
                    <td>{r.mine}</td>
                    <td>{r.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <p class="caption">
        {reference ? '第 ' + pad(n) + ' 套只列出起始与参考文件存在差异的结构项。' : ''}统计的是 Office
        文件中的结构标记数。数量相同也可能有文字、公式、范围或格式错误，请结合题目要求核对。此处不计分。
      </p>
    </>
  )
}
