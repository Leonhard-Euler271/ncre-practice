import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assemble, reset, execute, examples, colName, shiftFormula, hex32 } from '../src/core/sim'

function run(text: string, limit = 100) {
  const program = assemble(text)
  let state = reset()
  while (program[state.pc] && state.steps < limit) state = execute(state, program)
  return state
}
test('teaching machine · register masks, arithmetic flags, loop, signed shift and rotate', () => {
  assert.deepEqual(run(examples[0].code).regs.slice(0, 4), [0xaf, 0xa0, 0xa5, 0x5a])
  const overflow = run(examples[1].code, 2)
  assert.deepEqual([overflow.n, overflow.z, overflow.c, overflow.v], [true, false, false, true])
  const carry = run(examples[1].code, 4)
  assert.deepEqual([carry.n, carry.z, carry.c, carry.v], [false, true, true, false])
  const loop = run(examples[2].code)
  assert.equal(loop.regs[0], 15)
  assert.equal(loop.steps, 17)
  assert.deepEqual(run(examples[3].code).regs.slice(1, 4), [0x40000000, 0xc0000000, 0xc0000000])
  const borrow = run('MOV R0, #0\nSUBS R1, R0, #1')
  assert.deepEqual([borrow.n, borrow.z, borrow.c, borrow.v], [true, false, false, false])
  assert.equal(hex32(borrow.regs[1]), '0xFFFFFFFF')
  assert.equal(run('MOV R1, #1 ; init\nCMP R1, #1\nBEQ stop\nMOV R1, #4\nstop: LSL R2, R1, #2').regs[2], 4)
})
test('teaching machine · validates bounds, labels, and instructions', () => {
  for (const bad of [
    '',
    'MOV R8, #1',
    'MOV R1, #4294967296',
    'RET',
    'BNE xx',
    'LSR R1,R2,#32',
    'L: MOV R0,#1\nL: CMP R1,#1',
    'MOV R0, R1\n'.repeat(65),
  ]) {
    assert.throws(() => assemble(bad))
  }
})
test('formula copy · mixed and absolute references, quoted text, boundaries', () => {
  assert.equal(shiftFormula('=$A2*B$1+$D$3', 2, 3), '=$A5*D$1+$D$3')
  assert.equal(shiftFormula('=IF(A2="B2",SUM(C1:C2),0)', 1, 1), '=IF(B3="B2",SUM(D2:D3),0)')
  assert.equal(shiftFormula("='A1'!B3+LOG10(B1)+Sheet1!D$8", -1, 0), "='A1'!A3+LOG10(A1)+Sheet1!C$8")
  assert.equal(shiftFormula('=XFD1+A1048576', 1, 1), '=#REF!+#REF!')
  assert.equal(shiftFormula('=A1+B2', -1, -1), '=#REF!+A1')
  assert.deepEqual([1, 26, 27, 702, 703, 16384].map(colName), ['A', 'Z', 'AA', 'ZZ', 'AAA', 'XFD'])
})
