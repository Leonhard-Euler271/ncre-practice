import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import {
  archive,
  archiveLabs,
  archiveKey,
  fromGroup,
  collections,
  sheetMatch,
  archiveLink,
} from '../src/bank/archive'
import { groups, sources, sourceURL, sourceLabel } from '../src/bank/archive/sources'
import { guideHTML, fileMap } from '../src/core/handbook'
import { accepts } from '../src/core/grading'
import { initialData, decode } from '../src/core/state'
import { bank } from '../src/bank'
import { canonicalFormula } from '../src/core/inspect'

test('source locators and original answer cards stay independent from shuffled exercise keys', () => {
  assert.equal(archive.length, 285)
  assert.equal(collections.length, Object.keys(groups).length)
  assert.deepEqual(
    ['choice', 'fill', 'case', 'lab'].map((k) => archive.filter((q) => q.kind === k).length),
    [196, 40, 2, 47],
  )
  assert.equal(new Set(archive.map((x) => archiveLink(x))).size, 285)
  assert.equal(new Set(archive.map((x) => x.origin.source + ':' + x.origin.locator)).size, 285)
  const sourcesUsed = new Set(collections.flatMap((g) => g.refs))
  assert.deepEqual([...sourcesUsed].sort(), Object.keys(sources).sort())
  const allCards = archive.reduce((n, q) => n + q.origin.fields.length, 0)
  assert.equal(allCards, 316)
  for (const g of collections) {
    assert.ok(g.items.length)
    assert.ok(g.refs.every((id) => new URL(sources[id].url).protocol === 'https:'))
    for (const q of g.items) {
      const o = q.origin
      assert.ok(q.subject === g.subject && q.paper === g.id && o.group === g.id && g.refs.includes(o.source))
      assert.ok(o.focus.length >= 3 && o.reasoning.length >= 35 && q.explain.length >= 35, q.id)
      assert.ok(o.reasoning !== q.explain && sourceLabel(o))
      assert.ok(sourceURL(o).startsWith('https://'))
      if (g.type === 'official') assert.ok(o.page && sourceURL(o).includes('#page=' + o.page))
      if (o.source === 'series') assert.ok(o.part && o.part <= 42)
      assert.equal(
        o.fields.length,
        q.kind === 'choice' ? 1 : q.kind === 'fill' ? 2 : q.kind === 'lab' ? 0 : 20,
      )
      assert.deepEqual(
        sheetMatch(
          o,
          o.fields.map((f) => f.answers[0]),
        ),
        o.fields.map(() => true),
        q.id,
      )
      assert.ok(sheetMatch(o, []).every((v) => !v))
      for (const field of o.fields) {
        assert.ok(field.answers.every((s) => s.length <= 160 && accepts(field, s)))
        assert.ok(field.why.length > 10)
      }
      if (q.kind === 'lab')
        assert.equal(
          q.steps.reduce((n, s) => n + s.points, 0),
          q.points,
        )
    }
  }
  assert.deepEqual(
    archiveLabs.filter((l) => l.origin.steps).map((l) => l.origin.steps?.length),
    [11, 12, 9],
  )
  const keys = (n: number) =>
    fromGroup(n)!
      .items.filter((q) => q.kind === 'choice')
      .map((q) => q.origin.fields[0].answers[0])
      .join('')
  // Transcribed separately from the answer pages. Reordering a study variant must never change these.
  assert.equal(keys(101), 'AACABDBACA' + 'ABBCACDCDA')
  assert.equal(keys(102), 'CCDACABBCDBBCDABDDBACBAADDBDDACCBDDCBDCA')
  assert.equal(keys(103), 'CBCAAAADCCDDCABABDDBBCDADBCBDADDACAADCBD')
  assert.equal(keys(104), 'ACBDCDBAAD' + 'DCBDADAACD' + 'CBBBCCBBBDDDADBABDBC')
  assert.equal(keys(105), 'CABCBDAACDCCDADAABBC')
  assert.equal(keys(106), 'CACBDBCACDDC')
  assert.equal(keys(107), 'CDCDBBAADDAB')
  assert.equal(keys(108), 'ADBDCACADCBA')
  const flip = fromGroup(102)!.items[40].origin
  assert.deepEqual(sheetMatch(flip, ['软', '硬']), [true, true])
  assert.deepEqual(sheetMatch(flip, ['软', '软']), [false, true])
  const ref = fromGroup(102)!.items.at(-1)!.origin
  assert.ok(accepts(ref.fields[5], '0xffffffF5') && accepts(ref.fields[5], '0xFFFFFF5'))
  assert.ok(accepts(ref.fields[2], '0.06144') && accepts(ref.fields[2], '0.076'))
})
test('archives and source notes round-trip with pre-archive backups and reject invalid sheet data', () => {
  const data = initialData()
  const original = JSON.stringify(data)
  assert.deepEqual(decode(original, bank), data)
  for (const s of ['wps', 'embedded'] as const) {
    const c = data.courses[s]
    c.sheets = Object.fromEntries(
      archive
        .filter((q) => q.subject === s)
        .map((q) => [q.id, { values: q.origin.fields.map((f) => f.answers[0]), checked: true }]),
    )
  }
  assert.deepEqual(decode(JSON.stringify(data), bank), data)
  const sheet = data.courses.wps.sheets!
  const first = Object.keys(sheet)[0]
  sheet[first].values = ['Z']
  assert.throws(() => decode(JSON.stringify(data), bank))
  sheet[first].values = ['A', 'B']
  assert.throws(() => decode(JSON.stringify(data), bank))
  delete sheet[first]
  sheet[archive.find((q) => q.subject === 'embedded')!.id] = { values: ['A'], checked: true }
  assert.throws(() => decode(JSON.stringify(data), bank))
})
test('editable packs, guided formulas and reference values cover every indexed lab', () => {
  const files = unzipSync(readFileSync('materials/archive.zip'))
  assert.equal(fileMap.length, 63)
  assert.equal(new Set(fileMap.map((f) => f.name)).size, 63)
  assert.deepEqual(fileMap.map((f) => f.path).sort(), Object.keys(files).sort())
  assert.deepEqual(
    ['word', 'sheet', 'slides'].map((t) => archiveLabs.filter((l) => l.topic === t).length),
    [15, 16, 16],
  )
  const counts = [10, 6, 6, 12, 6, 7, 7, 6, 7, 6, 6, 6, 6, 7, 6, 21]
  let checked = 0
  for (const q of archiveLabs) {
    const key = archiveKey(q)
    const start = unzipSync(files[key.slice(8)])
    const num = q.origin.set!
    if (q.topic === 'word') {
      const xml = strFromU8(start['word/document.xml'])
      assert.ok(xml.includes(q.stem.match(/《(.*?)》/)?.[1] ?? '<w:p'), q.file)
      assert.throws(() => archiveKey(q, true))
    } else if (q.topic === 'slides') {
      assert.equal(
        Object.keys(start).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).length,
        counts[num - 1],
      )
      assert.ok(
        strFromU8(start['ppt/slides/slide1.xml']).includes(q.stem.match(/《(.*?)》/)?.[1] ?? '<p:sp'),
        q.file,
      )
      assert.throws(() => archiveKey(q, true))
    } else {
      const name = 'xl/worksheets/sheet1.xml'
      const worked = strFromU8(unzipSync(files[archiveKey(q, true).slice(8)])[name])
      const xml = strFromU8(start[name])
      assert.ok(!xml.includes('<f>'))
      for (const step of q.steps.filter((s) => s.rule)) {
        let ref = ''
        for (let row = 2; row <= 9; row++) {
          const re = new RegExp('<c r="' + step.rule + row + '"[^>]*><f>(.*?)</f><v>(.*?)</v></c>')
          const match = worked.match(re)
          assert.ok(match && match[2], q.file + ' ' + step.rule + row)
          if (row === 2) {
            ref = match[1].replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
            assert.ok(canonicalFormula(step.hint).includes(canonicalFormula(ref)), q.file + ' ' + ref)
          }
          checked++
        }
      }
    }
  }
  assert.equal(checked, 288)
  for (const s of ['wps', 'embedded'] as const) {
    const h = guideHTML(s)
    for (const q of archive.filter((q) => q.subject === s)) {
      assert.ok(h.includes('id="' + q.id + '"'))
      if (q.kind === 'lab') assert.ok(h.includes(q.file))
    }
    assert.ok(!h.includes('undefined') && !h.includes('<script'))
  }
})
