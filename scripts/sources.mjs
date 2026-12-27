import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tsImport } from 'tsx/esm/api'
const { archive, archiveLink, collections, groupType, sourceMode } = await tsImport(
  '../src/bank/archive/index.ts',
  import.meta.url,
)
const { sources, manuals, evidence, archiveTypes, sourceURL, sourceLabel } = await tsImport(
  '../src/bank/archive/sources.ts',
  import.meta.url,
)
const { subjects, pad } = await tsImport('../src/core/model.ts', import.meta.url)

const root = 'https://leonhard-euler271.github.io/ncre-practice/'
const md = (s) =>
  s
    .replace(/([\\*_\[\]|`])/g, '\\$1')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
const link = (title, url) => '[' + md(title) + '](' + url + ')'
const openGroup = (g) => link(g.title, root + '#archive/' + g.id)
const anchor = (i) => 'q' + pad(i + 1)
const cite = (o) => link(sourceLabel(o), sourceURL(o))
const bySubject = ['wps', 'embedded']
const write = (filename, lines) => writeFileSync(filename, lines.join('\n').trim() + '\n')

function chapter(g) {
  const lines = [
    '# ' + subjects[g.subject].short + ' · ' + g.title,
    '',
    '[返回资料索引](../SOURCES.md)　/　' + link('在线对照与配套练习', root + '#archive/' + g.id),
    '',
    g.date + ' · ' + groupType(g) + ' · ' + g.items.length + ' 则题解',
    '',
    g.note,
    '',
    '题号链接指向原始资料。选择题字母按原网页或 PDF 的顺序列出。站内练习另行编写，作答请用练习页上的选项或数据。',
    '',
    '## 本组资料',
    '',
    ...g.refs.map((id) => {
      const s = sources[id]
      return '- ' + link(s.name, s.url) + (s.pdf ? ' · ' + link('PDF', s.pdf) : '') + '　' + md(s.note)
    }),
    '',
    '## 题目目录',
    '',
    '| 原始定位 | 考点与题解 | 答案或步骤依据 |',
    '| --- | --- | --- |',
    ...g.items.map(
      ({ origin: o }, i) =>
        '| ' + cite(o) + ' | ' + link(o.focus, '#' + anchor(i)) + ' | ' + sourceMode(o) + ' |',
    ),
    '',
  ]
  for (const [i, q] of g.items.entries()) {
    const o = q.origin
    lines.push(
      '<a name="' + anchor(i) + '"></a>',
      '',
      '### ' + pad(i + 1) + '　' + md(o.focus),
      '',
      archiveTypes[evidence(o)] +
        ' · ' +
        cite(o) +
        ' · ' +
        link(q.kind === 'lab' ? '下载配套素材与实操' : '打开对照卡与变式', root + archiveLink(q)),
      '',
    )
    if (q.kind === 'choice' || q.kind === 'fill')
      lines.push(
        '**' +
          sourceMode(o) +
          '**　' +
          o.fields
            .map((f, j) => (o.fields.length === 1 ? '' : '第 ' + (j + 1) + ' 空 ') + '`' + f.answers[0] + '`')
            .join('　'),
        '',
      )
    lines.push(md(o.reasoning), '')
    if (o.caution) lines.push('> **核对提示**　' + md(o.caution), '')
    if (q.kind === 'case') {
      lines.push('**' + sourceMode(o) + '与逐空推导**', '')
      for (const [j, f] of o.fields.entries())
        lines.push(j + 1 + '. ' + md(f.prompt) + '　`' + f.answers[0] + '`　' + md(f.why))
      lines.push('')
    }
    if (o.steps)
      lines.push('**官方样题的操作步骤，由本站整理**', '', ...o.steps.map((s, j) => j + 1 + '. ' + md(s)), '')
    if (q.kind === 'lab') {
      lines.push(
        '**配套实操**　`' + q.file + '`',
        '',
        md(q.stem),
        '',
        ...q.steps.flatMap((s, j) => [j + 1 + '. **' + md(s.text) + '**　' + md(s.hint)]),
        '',
        '**验收**　' + md(q.explain),
        '',
      )
    }
  }
  return [...lines, '[返回资料索引](../SOURCES.md)　/　' + link('在线打开本组', root + '#archive/' + g.id)]
}

// These notes and the web app use the same source IDs. No external pages are downloaded by the build.
export function writeSources(base) {
  const dir = join(base, 'docs', 'answers')
  mkdirSync(dir, { recursive: true })
  const index = [
    '# 历年题解与资料索引',
    '',
    '**' +
      collections.length +
      ' 组资料 · ' +
      archive.length +
      ' 则题解 · ' +
      Object.keys(sources).length +
      ' 个题源与交叉核对页面**',
    '',
    '点「在线练习」打开对照卡，点「仓库题解」直接读 Markdown。逐题目录中的题号链接指向原站 PDF、题页或视频分集。先在原站读题，按原来的次序作答，再看推导。原题全文、图表、视频和原始文件留在来源站点，部分页面需要登录。',
    '',
    '- **官方样题**来自教育部教育考试院的[试题选登](https://ncre.neea.edu.cn/html1/category/1507/848-1.htm)。WPS 操作题的参考答案页省略了步骤，本项目另行整理了操作过程。',
    '- **第三方旧题**按网页标注或刊载日期收录。标题中的“真题”不能证明具体考试场次。预览内容不全的题集只收录可辨认的条目。错误或有歧义的答案在题解旁列出核对提示。',
    '- **考后回忆和讲解索引**仅作为操作主题线索。练习要求、数据和素材由本站制作。相同场景可能在多次考试反馈中出现，同一题的转载不重复计数。',
    '- **配套练习**与来源题目一一对应，各自有独立的答案或验收标准。练习分数仅供自测。',
    '',
  ]
  for (const sub of bySubject) {
    const gs = collections.filter((g) => g.subject === sub)
    index.push(
      '## ' + subjects[sub].short + ' · ' + gs.flatMap((g) => g.items).length + ' 则',
      '',
      '| 日期依据 | 资料性质 | 在线练习 | 仓库题解 |',
      '| --- | --- | --- | --- |',
    )
    for (const g of gs) {
      write(join(dir, g.id + '.md'), chapter(g))
      index.push(
        '| ' +
          g.date +
          ' | ' +
          groupType(g) +
          ' | ' +
          openGroup(g) +
          ' | ' +
          link(g.items.length + ' 题', 'answers/' + g.id + '.md') +
          ' |',
      )
    }
    index.push('')
    for (const g of gs) {
      index.push(
        '### ' + g.date + ' · ' + g.title,
        '',
        md(g.note),
        '',
        '| 原始定位 | 在仓库读题解 | 在线对照与练习 |',
        '| --- | --- | --- |',
        ...g.items.map(
          (q, i) =>
            '| ' +
            cite(q.origin) +
            ' | ' +
            link(q.origin.focus, 'answers/' + g.id + '.md#' + anchor(i)) +
            ' | ' +
            link(q.kind === 'lab' ? '配套实操' : '对照与变式', root + archiveLink(q)) +
            ' |',
        ),
        '',
      )
    }
  }
  index.push(
    '## 题源与交叉核对页面',
    '',
    '| 资料 | 收录范围或限制 |',
    '| --- | --- |',
    ...Object.values(sources).map(
      (s) =>
        '| ' + link(s.name, s.url) + (s.pdf ? ' · ' + link('PDF', s.pdf) : '') + ' | ' + md(s.note) + ' |',
    ),
    '',
    '## 技术参考与备考笔记',
    '',
    ...Object.values(manuals).map((s) => '- ' + link(s.name, s.url)),
    '',
    '发现原页更换、题号偏移或推导有误，请[提交勘误](https://github.com/Leonhard-Euler271/ncre-practice/issues/new)，附上资料组、题号以及可核对的依据。',
  )
  write(join(base, 'docs', 'SOURCES.md'), index)
  console.log('Wrote source index and', collections.length, 'answer chapters')
}
