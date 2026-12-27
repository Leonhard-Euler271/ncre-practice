import { useMemo, useState, useRef } from 'preact/hooks'
import {
  ArrowRight,
  Check,
  ArrowRightLeft,
  Clock3,
  Play,
  RotateCcw,
  StepForward,
  Terminal,
  SquarePen,
  Cpu,
  Table2,
} from 'lucide-preact'
import { assemble, execute, reset, hex32, examples, colName, shiftFormula } from '../core/sim'
import { PageHeading, SectionTitle } from './common'
import { useApp, go } from '../app-state'
import { range, pad, type Topic } from '../core/model'

export function Tools() {
  const { sub } = useApp()
  const [tab, setTab] = useState(0)
  const wps = sub === 'wps'
  const titles = wps ? ['公式填充', '条件统计', '页面排版'] : ['ARM 单步', 'GPIO 位操作', '通信与定时器']
  const topic: Topic = wps ? (tab === 2 ? 'word' : 'sheet') : tab === 0 ? 'arm' : 'hardware'
  return (
    <div class="stack">
      <PageHeading title="互动实验" subtitle="先猜一次结果，再改动参数验证。实验独立运行，不计入做题进度。">
        <button class="btn outline" onClick={() => go('study', topic)}>
          配套专项
          <ArrowRight size={16} />
        </button>
      </PageHeading>
      <div class="segments fit tool-tabs">
        {titles.map((t, i) => (
          <button aria-pressed={tab === i} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>
      {wps ? (
        tab === 0 ? (
          <Formula />
        ) : tab === 1 ? (
          <Conditions />
        ) : (
          <LayoutDemo />
        )
      ) : tab === 0 ? (
        <Arm />
      ) : tab === 1 ? (
        <Gpio />
      ) : (
        <Signals />
      )}
    </div>
  )
}

const formulas = ['=$A2*B$1', '=B2*$F$1', '=SUM(B2:C2)', '=IF(B2>=60,"达标","补练")']
function Formula() {
  const [source, change] = useState(formulas[0])
  const [pos, move] = useState([5, 5])
  const [x, y] = pos
  const result = shiftFormula(source, x - 3, y - 3)
  const dragging = useRef(false)
  function track(x: number, y: number) {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-cell]')
    if (hit) {
      move(hit.dataset.cell!.split('-').map(Number))
    }
  }
  return (
    <div class="experiment">
      <section class="card tool-box">
        <SectionTitle title="拖动公式，观察引用" icon={Table2} />
        <p class="secondary">从蓝色的 C3 拖到目标格，或直接点击任意单元格。</p>
        <div class="formula-input">
          <b>C3</b>
          <i>fx</i>
          <input
            aria-label="源公式"
            spellcheck={false}
            maxLength={150}
            value={source}
            onInput={(e) => change(e.currentTarget.value)}
          />
        </div>
        <div
          class="spreadsheet"
          onPointerMove={(e) => {
            if (dragging.current) track(e.clientX, e.clientY)
          }}
          onPointerUp={(e) => {
            if (dragging.current) track(e.clientX, e.clientY)
            dragging.current = false
          }}
          onPointerCancel={() => {
            dragging.current = false
          }}
        >
          {range(8).map((row) =>
            range(8).map((col) => {
              const addr = colName(col) + row
              const from = col === 3 && row === 3,
                to = col === x && row === y
              if (!row || !col)
                return (
                  <div class={'grid-header' + (row === y || col === x ? ' lit' : '')}>
                    {!row && !col ? '' : !row ? colName(col) : row}
                  </div>
                )
              return (
                <button
                  aria-label={addr}
                  class={from ? 'from' : to ? 'to' : ''}
                  data-cell={col + '-' + row}
                  onPointerDown={(e) => {
                    if (from) {
                      dragging.current = true
                      e.currentTarget.setPointerCapture(e.pointerId)
                    }
                  }}
                  onClick={(e) => {
                    if (!from || e.detail === 0) move([col, row])
                  }}
                >
                  {from ? 'C3' : to ? addr : ''}
                  {from && <i />}
                </button>
              )
            }),
          )}
        </div>
        <div class="align gap8 wrap formula-presets">
          {['混合引用', '固定参数', '范围求和', '条件判断'].map((label, i) => (
            <button
              class={'chip' + (source === formulas[i] ? ' selected' : '')}
              onClick={() => change(formulas[i])}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <aside class="card tool-box">
        <SectionTitle title={'填充到 ' + colName(x) + y} />
        <div class="tool-readout">
          <code>{result || '请填写源公式'}</code>
        </div>
        <div class="calc-list">
          <div>
            <span>列偏移</span>
            <b>
              {x - 3 > 0 ? '+' : ''}
              {x - 3}
            </b>
          </div>
          <div>
            <span>行偏移</span>
            <b>
              {y - 3 > 0 ? '+' : ''}
              {y - 3}
            </b>
          </div>
          {['A2', '$A2', 'B$1', '$F$1'].map((s) => (
            <div>
              <code>{s}</code>
              <ArrowRight size={14} />
              <code>{shiftFormula(s, x - 3, y - 3)}</code>
            </div>
          ))}
        </div>
        <p class="example">先算偏移量，再看 $ 在哪一边。$A2 固定列，B$1 固定行。移出有效范围会显示 #REF!。</p>
        <p class="caption">
          演示常见 A1 单元格引用与范围的复制规则，不执行公式。暂不解析结构化引用、外部链接和命名范围。
        </p>
        <button
          class="link"
          onClick={() => {
            change(formulas[0])
            move([5, 5])
          }}
        >
          <RotateCcw size={14} />
          重置示例
        </button>
      </aside>
    </div>
  )
}
const orders = [
  ['华东', '完成', 820],
  ['华北', '待发', 290],
  ['华东', '待发', 1200],
  ['华南', '完成', 950],
  ['华北', '完成', 1450],
  ['华东', '完成', 570],
  ['华南', '待发', 680],
  ['华东', '完成', 1230],
] as const
function Conditions() {
  const [area, setArea] = useState<string>('华东')
  const [state, setState] = useState<string>('完成')
  const [min, setMin] = useState(500)
  const matches = orders.map(([r, s, m]) => r === area && s === state && m >= min)
  const total = orders.reduce((a, r, i) => a + (matches[i] ? r[2] : 0), 0)
  const n = matches.filter(Boolean).length
  return (
    <div class="experiment">
      <section class="card tool-box">
        <SectionTitle title="多条件统计" icon={Table2} />
        <div class="filter-controls">
          <label>
            区域
            <select value={area} onChange={(e) => setArea(e.currentTarget.value)}>
              {['华东', '华北', '华南'].map((s) => (
                <option>{s}</option>
              ))}
            </select>
          </label>
          <label>
            状态
            <select value={state} onChange={(e) => setState(e.currentTarget.value)}>
              {['完成', '待发'].map((s) => (
                <option>{s}</option>
              ))}
            </select>
          </label>
          <label>
            最低金额<span class="mono">{min}</span>
            <input
              aria-label="最低金额"
              type="range"
              min={0}
              max={1500}
              step={50}
              value={min}
              onInput={(e) => setMin(+e.currentTarget.value)}
            />
          </label>
        </div>
        <table class="sample-table">
          <thead>
            <tr>
              {['1', 'A · 区域', 'B · 状态', 'C · 金额', '命中'].map((t) => (
                <th>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((r, i) => (
              <tr class={matches[i] ? 'positive' : ''}>
                <th>{i + 2}</th>
                {r.map((t) => (
                  <td>{t}</td>
                ))}
                <td>{matches[i] ? <Check size={15} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside class="card tool-box">
        <SectionTitle title="匹配结果" />
        <p class="secondary">满足三个条件的记录数</p>
        <div class="tool-readout">
          <strong>{n}</strong>
          <code>{`=COUNTIFS(A2:A9,"${area}",B2:B9,"${state}",C2:C9,">=${min}")`}</code>
        </div>
        <p class="secondary">符合条件的总金额</p>
        <div class="tool-readout">
          <strong>{total}</strong>
          <code>{`=SUMIFS(C2:C9,A2:A9,"${area}",B2:B9,"${state}",C2:C9,">=${min}")`}</code>
        </div>
        <p class="example">
          SUMIFS 的第一个参数是求和区域，接下来的条件区域必须与它等大。把金额门槛写在 E2 时，条件写成
          "&gt;="&amp;E2。
        </p>
      </aside>
    </div>
  )
}

function LayoutDemo() {
  const [mode, setMode] = useState(0)
  const [linked, link] = useState(true)
  const [restart, renumber] = useState(false)
  const independent = mode === 2
  return (
    <div class="experiment">
      <section class="card tool-box">
        <SectionTitle title="封面、正文与页码" />
        <div class="segments">
          {['连续正文', '分页符', '下一页分节符'].map((s, i) => (
            <button aria-pressed={mode === i} onClick={() => setMode(i)}>
              {s}
            </button>
          ))}
        </div>
        <div class="paper-simulation">
          {[0, ...(mode ? [1] : [])].map((i) => (
            <div class="fake-page">
              <small>第 {i === 1 && independent ? 2 : 1} 节</small>
              {!i && <div class="fake-title">调研报告</div>}
              {(i === 1 || !mode) && (
                <>
                  <b>一、调研方法</b>
                  {range(5).map(() => (
                    <i />
                  ))}
                </>
              )}
              <span>
                {i === 0 && independent && !linked ? '' : i === 1 && independent && restart ? '1' : i + 1}
              </span>
            </div>
          ))}
        </div>
        <p class="caption">示意图将页脚简化为一个页码域。实际操作时应在取消链接后，再删除封面的页码。</p>
      </section>
      <aside class="card tool-box">
        <SectionTitle title="让正文从第 1 页开始" />
        <p class="secondary">先选择下一页分节符，再依次完成下列设置。</p>
        <label class="check-line">
          <input
            type="checkbox"
            checked={!linked}
            disabled={!independent}
            onChange={(e) => link(!e.currentTarget.checked)}
          />
          取消页脚链接并删除封面页码
        </label>
        <label class="check-line">
          <input
            type="checkbox"
            checked={restart}
            disabled={!independent}
            onChange={(e) => renumber(e.currentTarget.checked)}
          />
          正文的起始页码设为 1
        </label>
        <p class="example">
          {!mode
            ? '连续内容会顺着剩余空间排版。'
            : mode === 1
              ? '分页符能换页，两个页面仍在同一节，页脚设置共享。'
              : !linked && restart
                ? '完成。封面没有页码，正文是单独的第 2 节，编号从 1 开始。'
                : '已得到两个节。页脚内容的链接和页码的编号起点需分别设置。'}
        </p>
      </aside>
    </div>
  )
}

function Arm() {
  const [code, setCode] = useState(examples[0].code)
  const [s, set] = useState(reset)
  const [editing, edit] = useState(false)
  const [draft, type] = useState(code)
  const [error, fail] = useState('')
  const prog = useMemo(() => assemble(code), [code])
  const finished = s.pc >= prog.length
  function load(value: string) {
    try {
      assemble(value)
      setCode(value)
      set(reset())
      edit(false)
      fail('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  function run() {
    let temp = s
    for (let i = 0; i < 256 && temp.pc < prog.length; i++) temp = execute(temp, prog)
    if (temp.pc < prog.length) temp.trace = '已运行 256 步，暂时停下。请检查循环的结束条件。'
    set(temp)
  }
  const selected = examples.find((t) => t.code === code)
  return (
    <div class="experiment">
      <section class="card tool-box">
        <SectionTitle title="ARM 指令单步执行" icon={Terminal}>
          <button
            class="link"
            onClick={() => {
              type(code)
              edit(!editing)
              fail('')
            }}
          >
            <SquarePen size={15} />
            {editing ? '取消编辑' : '编辑指令'}
          </button>
        </SectionTitle>
        <div class="align wrap gap8">
          {examples.map((ex) => (
            <button class={'chip' + (ex.code === code ? ' selected' : '')} onClick={() => load(ex.code)}>
              {ex.name}
            </button>
          ))}
        </div>
        {editing ? (
          <div>
            <textarea
              class="code-editor mono"
              value={draft}
              aria-label="指令编辑器"
              maxLength={4096}
              spellcheck={false}
              onInput={(e) => type(e.currentTarget.value)}
            />
            {error && (
              <p class="bad" role="alert">
                {error}
              </p>
            )}
            <button class="btn primary" onClick={() => load(draft)}>
              载入程序
            </button>
          </div>
        ) : (
          <>
            <div class="instructions mono">
              {prog.map((cmd, i) => (
                <div class={s.pc === i ? 'active' : ''}>
                  <span>{pad(i + 1)}</span>
                  <i>{s.pc === i ? '→' : ''}</i>
                  {cmd.line}
                </div>
              ))}
              <div class={finished ? 'active' : ''}>
                <span>·</span>
                <i />
                {finished ? '执行完毕' : 'END'}
              </div>
            </div>
            <div class="align gap10 wrap">
              <button class="btn primary" disabled={finished} onClick={() => set(execute(s, prog))}>
                <StepForward size={16} />
                单步执行
              </button>
              <button class="btn outline" disabled={finished} onClick={run}>
                <Play size={15} />
                运行到底
              </button>
              <button class="btn plain" onClick={() => set(reset())}>
                <RotateCcw size={15} />
                重置
              </button>
            </div>
            <p class="example" aria-live="polite">
              {s.trace}
            </p>
            {selected && <p class="secondary">{selected.tip}</p>}
          </>
        )}
        <details>
          <summary>支持的教学指令与限制</summary>
          <p>
            输入 R0 到 R7 和 # 开头的十进制、十六进制立即数。支持
            MOV、ADD、ADDS、SUB、SUBS、CMP、AND、BIC、ORR、EOR、LSL、LSR、ASR、ROR、BNE 和
            BEQ。标签以冒号结尾，注释以分号开始。
          </p>
          <p>
            仅模拟 32 位整数语义，移位量为 #1～#31。只有 ADDS、SUBS、CMP
            写标志位。立即数未限制为真实指令可编码的范围。没有内存、流水线或外设，不能用来生成目标代码。
          </p>
        </details>
      </section>
      <aside class="card tool-box registers">
        <SectionTitle title="寄存器">
          <span class="caption">已执行 {s.steps} 步</span>
        </SectionTitle>
        <div class="flags">
          {(['n', 'z', 'c', 'v'] as const).map((f, i) => (
            <div class={s[f] ? 'set' : ''}>
              <span>
                {f.toUpperCase()} · {['负', '零', '进位', '溢出'][i]}
              </span>
              <strong>{+s[f]}</strong>
            </div>
          ))}
        </div>
        <table class="sample-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>十六进制</th>
              <th>有符号</th>
            </tr>
          </thead>
          <tbody>
            {s.regs.map((r, i) => (
              <tr class={r ? 'positive' : ''}>
                <th>R{i}</th>
                <td class="mono">{hex32(r)}</td>
                <td class="mono">{r | 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="caption">C 表示加法进位或减法无借位。V 用于带符号溢出。执行前所有寄存器和标志均为 0。</p>
      </aside>
    </div>
  )
}

function Gpio() {
  const [port, write] = useState(0xaf)
  const [pin, choose] = useState(4)
  const [low, active] = useState(true)
  const mask = 1 << pin
  const set = !!(port & mask)
  const on = low ? !set : set
  const bits = range(8).reverse()
  return (
    <div class="experiment">
      <section class="card tool-box">
        <SectionTitle title="8 位 GPIO 端口" icon={Cpu} />
        <p class="secondary">把接有 LED 的管脚看作已配置的推挽输出，点击每一位改变高低电平。</p>
        <div class="bits">
          {bits.map((i) => (
            <button
              aria-label={'bit ' + i}
              aria-pressed={!!(port & (1 << i))}
              class={pin === i ? 'selected' : ''}
              onClick={() => write(port ^ (1 << i))}
            >
              <span>{i}</span>
              <b>{(port >> i) & 1}</b>
            </button>
          ))}
        </div>
        <div class="align wrap gap12">
          <div class="badge pale mono">{hex32(port, 2)}</div>
          <div class="caption">十进制 {port}</div>
          <button
            class="link right"
            onClick={() => {
              write(0xaf)
              choose(4)
              active(true)
            }}
          >
            <RotateCcw size={15} />
            重置
          </button>
        </div>
        <div class="led-demo">
          <label>
            LED 引脚
            <select value={pin} onChange={(e) => choose(+e.currentTarget.value)}>
              {bits.map((b) => (
                <option value={b}>bit {b}</option>
              ))}
            </select>
          </label>
          <div class="segments fit">
            {[true, false].map((v) => (
              <button aria-pressed={low === v} onClick={() => active(v)}>
                {v ? '低' : '高'}电平有效
              </button>
            ))}
          </div>
          <div class={'led ' + (on ? 'on' : '')}>
            <i />
            {on ? '亮' : '灭'}
          </div>
        </div>
        <div class="align gap8 wrap">
          <button class="btn soft" onClick={() => write(port | mask)}>
            置 1
          </button>
          <button class="btn soft" onClick={() => write(port & ~mask)}>
            清 0
          </button>
          <button class="btn soft" onClick={() => write(port ^ mask)}>
            翻转
          </button>
        </div>
      </section>
      <aside class="card tool-box">
        <SectionTitle title="位运算推导" />
        <div class="calc-list">
          <div>
            <span>正掩码</span>
            <code>
              1 &lt;&lt; {pin} = {hex32(mask, 2)}
            </code>
          </div>
          <div>
            <span>置位</span>
            <code>
              {hex32(port, 2)} | {hex32(mask, 2)} = {hex32(port | mask, 2)}
            </code>
          </div>
          <div>
            <span>清零</span>
            <code>
              {hex32(port, 2)} &amp; {hex32(255 ^ mask, 2)} = {hex32(port & ~mask, 2)}
            </code>
          </div>
          <div>
            <span>翻转</span>
            <code>
              {hex32(port, 2)} ^ {hex32(mask, 2)} = {hex32(port ^ mask, 2)}
            </code>
          </div>
        </div>
        <p class="example">
          若配置口每引脚占两位，bit {pin} 在配置口对应位 {2 * pin + 1}:{2 * pin}，选中字段的掩码为{' '}
          {hex32(3 << (pin * 2), 4)}。配置口与数据口不能混用。
        </p>
      </aside>
    </div>
  )
}

function Signals() {
  const [clock, update] = useState([50, 49, 4, 10])
  const [uart, change] = useState([115200, 8, 0, 1, 64])
  const [mhz, prescale, div, ms] = clock
  const [baud, bits, parity, stop, bytes] = uart
  const hz = (mhz * 1e6) / (prescale + 1) / div,
    ticks = (hz * ms) / 1000
  const frame = 1 + bits + parity + stop,
    time = ((frame * bytes) / baud) * 1000
  const fmt = (x: number) => Number(x.toFixed(6))
  function field(
    t: string,
    list: number[],
    set: (a: number[]) => void,
    i: number,
    values?: number[],
    max = 1e6,
  ) {
    function assign(n: number) {
      const c = list.slice()
      c[i] = Math.min(max, Math.max(i === 1 && list === clock ? 0 : 1, Math.trunc(n)))
      set(c)
      return c[i]
    }
    return (
      <label>
        {t}
        {values ? (
          <select
            value={list[i]}
            onChange={(e) => {
              const c = list.slice()
              c[i] = +e.currentTarget.value
              set(c)
            }}
          >
            {values.map((v) => (
              <option value={v}>{v}</option>
            ))}
          </select>
        ) : (
          <input
            type="number"
            min={i === 1 && list === clock ? 0 : 1}
            max={max}
            step={1}
            value={list[i]}
            onInput={(e) => {
              if (e.currentTarget.value) assign(+e.currentTarget.value)
            }}
            onBlur={(e) => {
              e.currentTarget.value = String(assign(+e.currentTarget.value))
            }}
          />
        )}
      </label>
    )
  }
  return (
    <div class="experiment equal">
      <section class="card tool-box">
        <SectionTitle title="定时器分频" icon={Clock3} />
        <div class="input-grid">
          {field('PCLK（MHz）', clock, update, 0, undefined, 500)}
          {field('预分频字段 PRE', clock, update, 1, undefined, 255)}
          {field('后级实际除数', clock, update, 2, [2, 4, 8, 16])}
          {field('目标周期（ms）', clock, update, 3, undefined, 60000)}
        </div>
        <div class="tool-readout">
          <strong>{fmt(hz)} Hz</strong>
          <code>
            f = {mhz} × 10⁶ ÷ ({prescale} + 1) ÷ {div}
          </code>
        </div>
        <div class="calc-list">
          <div>
            <span>每个计数周期</span>
            <b>{fmt(1e6 / hz)} μs</b>
          </div>
          <div>
            <span>理想计数拍数</span>
            <b>{fmt(ticks)}</b>
          </div>
          <div>
            <span>最近整数拍数</span>
            <b>{Math.max(1, Math.round(ticks))}</b>
          </div>
        </div>
        <p class="example">
          {ticks > 65536
            ? '这个周期已超过按最多 65536 拍计算的 16 位定时器范围，可增大分频。'
            : '若题设规定从 N−1 数到 0 共 N 拍，初值取 ' +
              (Math.max(1, Math.round(ticks)) - 1) +
              '。寄存器写入规则以具体芯片为准。'}
        </p>
      </section>
      <section class="card tool-box">
        <SectionTitle title="UART 帧开销" icon={ArrowRightLeft} />
        <div class="input-grid">
          {field('速率（bit/s）', uart, change, 0, [4800, 9600, 19200, 38400, 57600, 115200, 128000])}
          {field('数据位', uart, change, 1, [7, 8])}
          {field('校验位数', uart, change, 2, [0, 1])}
          {field('停止位数', uart, change, 3, [1, 2])}
          {field('发送帧数', uart, change, 4)}
        </div>
        <div class="uart-frame">
          {range(frame).map((i) => (
            <span class={i === 0 ? 'start' : i <= bits ? 'payload' : i <= bits + parity ? 'parity' : 'stop'}>
              {i === 0 ? 'S' : i <= bits ? 'D' + (i - 1) : i <= bits + parity ? 'P' : 'T'}
            </span>
          ))}
        </div>
        <div class="tool-readout">
          <strong>{fmt(time)} ms</strong>
          <code>
            {bytes} 帧 × {frame} 位 ÷ {baud} bit/s × 1000
          </code>
        </div>
        <p class="secondary">
          S 为起始位，D 为数据位，P 为校验位，T 为停止位。连续发送时有效数据占比为 {fmt((bits / frame) * 100)}
          %。
        </p>
      </section>
    </div>
  )
}
