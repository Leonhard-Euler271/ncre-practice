/** A small, deliberately limited 32-bit teaching machine. No memory or system access. */
export type Machine = {
  regs: number[]
  n: boolean
  z: boolean
  c: boolean
  v: boolean
  pc: number
  steps: number
  trace: string
}
export const reset = (): Machine => ({
  regs: Array<number>(8).fill(0),
  n: false,
  z: false,
  c: false,
  v: false,
  pc: 0,
  steps: 0,
  trace: '点击“单步执行”观察寄存器。',
})
export const hex32 = (n: number, len = 8) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(len, '0')
type Op =
  | 'MOV'
  | 'ADD'
  | 'ADDS'
  | 'SUB'
  | 'SUBS'
  | 'CMP'
  | 'AND'
  | 'BIC'
  | 'ORR'
  | 'EOR'
  | 'LSL'
  | 'LSR'
  | 'ASR'
  | 'ROR'
  | 'BNE'
  | 'BEQ'
type Operand = { reg: number } | { value: number }
export type Instruction = { op: Op; target: number; left: Operand; right: Operand; line: string }
const ops = new Set<Op>([
  'MOV',
  'ADD',
  'ADDS',
  'SUB',
  'SUBS',
  'CMP',
  'AND',
  'BIC',
  'ORR',
  'EOR',
  'LSL',
  'LSR',
  'ASR',
  'ROR',
  'BNE',
  'BEQ',
])
export function assemble(code: string): Instruction[] {
  const labels = new Map<string, number>(),
    lines: { line: string; number: number }[] = []
  if (code.length > 4096) throw Error('程序过长。')
  code.split(/\r?\n/).forEach((row, i) => {
    let s = row.split(';')[0].trim().toUpperCase()
    if (!s) return
    const label = s.match(/^([A-Z_]\w*):/)
    if (label) {
      if (labels.has(label[1])) throw Error('重复的标签 ' + label[1])
      labels.set(label[1], lines.length)
      s = s.slice(label[0].length).trim()
    }
    if (s) lines.push({ line: s, number: i + 1 })
  })
  if (!lines.length || lines.length > 64) throw Error('请输入 1 到 64 条指令。')
  return lines.map(({ line, number }) => {
    const fail = (msg: string): never => {
      throw Error(`第 ${number} 行 · ${msg}`)
    }
    function reg(s: string) {
      if (!/^R[0-7]$/.test(s)) return fail('请使用 R0 到 R7。')
      return Number(s.slice(1))
    }
    function value(s: string): Operand {
      if (s.startsWith('R')) return { reg: reg(s) }
      if (!/^#(?:-?\d+|0X[\dA-F]+)$/.test(s)) return fail('立即数以 # 开头，例如 #10 或 #0xFF。')
      const n = Number(s.slice(1))
      if (n > 0xffffffff || n < -2147483648) return fail('立即数超过 32 位。')
      return { value: n >>> 0 }
    }
    const op = line.split(/\s/)[0] as Op
    if (!ops.has(op)) return fail('暂不支持 ' + op)
    const a = line
      .slice(op.length)
      .trim()
      .split(/\s*,\s*/)
    const blank = { value: 0 }
    if (op === 'BNE' || op === 'BEQ') {
      const target = labels.get(a[0])
      if (a.length !== 1 || target === undefined) return fail('未找到跳转标签。')
      return { op, target, left: blank, right: blank, line }
    }
    if (a.length !== (op === 'MOV' || op === 'CMP' ? 2 : 3)) return fail('操作数数量不对，请用英文逗号分隔。')
    const target = reg(a[0])
    const left = op === 'MOV' ? blank : { reg: reg(op === 'CMP' ? a[0] : a[1]) }
    const right = value(a.at(-1)!)
    if (
      ['LSL', 'LSR', 'ASR', 'ROR'].includes(op) &&
      (!('value' in right) || right.value < 1 || right.value > 31)
    )
      return fail('移位量须为 #1 到 #31。')
    return { op, target, left, right, line }
  })
}
export function execute(s: Machine, code: Instruction[]): Machine {
  const ins = code[s.pc]
  if (!ins) return s
  const res: Machine = { ...s, regs: [...s.regs], pc: s.pc + 1, steps: s.steps + 1 }
  const read = (x: Operand) => ('reg' in x ? s.regs[x.reg] : x.value)
  const { op, target } = ins
  if (op === 'BNE' || op === 'BEQ') {
    const jump = op === 'BNE' ? !s.z : s.z
    if (jump) res.pc = target
    res.trace = `${op} · Z=${+s.z}，${jump ? '跳转到第 ' + (target + 1) + ' 条指令' : '不跳转'}。`
    return res
  }
  const a = read(ins.left),
    b = read(ins.right)
  let d = 0
  switch (op) {
    case 'ADD':
    case 'ADDS':
      d = a + b
      break
    case 'SUB':
    case 'SUBS':
    case 'CMP':
      d = a - b
      break
    case 'MOV':
      d = b
      break
    case 'AND':
      d = a & b
      break
    case 'BIC':
      d = a & ~b
      break
    case 'ORR':
      d = a | b
      break
    case 'EOR':
      d = a ^ b
      break
    case 'LSL':
      d = a << b
      break
    case 'ASR':
      d = a >> b
      break
    case 'LSR':
      d = a >>> b
      break
    case 'ROR':
      d = (a >>> b) | (a << (32 - b))
      break
  }
  const u = d >>> 0
  const status = op === 'CMP' || op === 'ADDS' || op === 'SUBS'
  if (status) {
    res.n = !!(u & 0x80000000)
    res.z = u === 0
    const add = op === 'ADDS'
    res.c = add ? d > 0xffffffff : a >= b
    res.v = !!((add ? ~(a ^ b) : a ^ b) & (a ^ u) & 0x80000000)
  }
  if (op !== 'CMP') res.regs[target] = u
  res.trace =
    op === 'CMP'
      ? `CMP · 差为 ${hex32(u)}，只更新标志位。`
      : `${op} · R${target} ← ${hex32(u)}，${status ? '同步更新 NZCV' : '标志位保持不变'}。`
  return res
}

export function colName(index: number) {
  if (index < 1 || index > 16384) return '#REF!'
  let s = ''
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
export function shiftFormula(source: string, dx: number, dy: number) {
  return source.replace(
    /"(?:[^"]|"")*"|'(?:[^']|'')*'|(^|[^A-Za-z0-9_.$])(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d*)(?![\w.(!])/g,
    (token, prefix, lockX, letter, lockY, n) => {
      if (prefix === undefined) return token
      const x = Array.from<string>(letter.toUpperCase()).reduce((v, ch) => v * 26 + ch.charCodeAt(0) - 64, 0)
      const col = colName(x + (lockX ? 0 : dx))
      const row = Number(n) + (lockY ? 0 : dy)
      return prefix + (col === '#REF!' || row < 1 || row > 1048576 ? '#REF!' : lockX + col + lockY + row)
    },
  )
}
export const examples = [
  {
    name: '位清零与置位',
    code: 'MOV R0, #0xAF\nBIC R1, R0, #0x0F\nORR R2, R1, #0x05\nEOR R3, R2, #0xFF',
    tip: '先保留高四位，再写入 5，最后翻转低八位。猜猜 R3 是多少。',
  },
  {
    name: '进位与溢出',
    code: 'MOV R0, #0x7FFFFFFF\nADDS R1, R0, #1\nMOV R2, #0xFFFFFFFF\nADDS R3, R2, #1\nCMP R3, #0',
    tip: '先观察最大正数加一时的 V，再比较全 1 加一后的 C 和 Z。',
  },
  {
    name: '累加循环',
    code: 'MOV R0, #0\nMOV R1, #5\nloop: ADD R0, R0, R1\nSUBS R1, R1, #1\nBNE loop',
    tip: '每轮先累加再递减，直到 Z 为 1。看看循环共执行了多少次。',
  },
  {
    name: '移位与符号',
    code: 'MOV R0, #0x80000001\nLSR R1, R0, #1\nASR R2, R0, #1\nROR R3, R0, #1',
    tip: '逻辑右移、算术右移和循环右移在高位的填入规则各不相同。',
  },
]
