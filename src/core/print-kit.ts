import { kit, kitLabel, kitCount, type Kit } from '../bank/library'
import { sectionOf } from '../bank'
import { type Question, type Subject, letters, pad, topics } from './model'
import { refLabel } from './pack'
const escapeText = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const figure = (data: string, alt: string) =>
  /^UklGR[A-Za-z0-9+/]+=*$/.test(data)
    ? `<img alt="${escapeText(alt)}" src="data:image/webp;base64,${data}">`
    : ''
const e = escapeText
function prompt(q: Question) {
  const pics = q.personal?.pics || []
  const picOptions =
    q.kind === 'choice' && pics.length === 4 && q.options.every((v, i) => v === '见图 ' + letters[i])
  let text = `<p>${e(q.stem)}</p>`
  if (q.personal?.context) text += `<p class="note">补充条件　${e(q.personal.context)}</p>`
  if (!picOptions) text += pics.map((p, i) => figure(p, '题图 ' + (i + 1))).join('')
  if (q.kind === 'choice') {
    return (
      text +
      '<ol type="A">' +
      q.options.map((s, i) => '<li>' + (picOptions ? figure(pics[i], s) : e(s)) + '</li>').join('') +
      '</ol>'
    )
  }
  if (q.kind === 'lab') {
    return (
      text +
      `<p class="file">${q.operation ? '考生文件夹副本' : '配套素材'} · ${e(q.file)}　逐项自评</p>` +
      q.steps
        .map(
          (s, i) =>
            `<div class="step"><b>□ ${pad(s.sourceNo ?? i + 1)}　${s.points} 分</b><p>${e(s.text)}</p>${s.figure ? figure(s.figure, '步骤附图') : ''}</div>`,
        )
        .join('')
    )
  }
  if (q.code) text += `<pre>${e(q.code)}</pre>`
  if (q.program) text += `<pre>${e(q.program).replace(/\{\{(\d+)\}\}/g, '【$1】______')}</pre>`
  return (
    text +
    '<div class="fields">' +
    q.fields.map((f, i) => `<div>${pad(i + 1)}　${e(f.prompt)} <span class="line"></span></div>`).join('') +
    '</div>'
  )
}
function solution(q: Question) {
  let notes = ''
  if (q.kind === 'choice') notes = `<strong>${letters[q.answer]}　${e(q.options[q.answer])}</strong>`
  else if (q.kind === 'lab')
    notes = q.steps
      .map(
        (s, i) =>
          `<div class="step"><b>${pad(s.sourceNo ?? i + 1)}　${s.points} 分</b><p>${e(s.hint)}</p></div>`,
      )
      .join('')
  else
    notes = q.fields
      .map(
        (f, i) =>
          `<div class="step"><b>${pad(i + 1)}　${e(f.answers.join(' / '))}</b>${q.kind === 'case' ? '<p>' + e(f.why) + '</p>' : ''}</div>`,
      )
      .join('')
  return notes + '<p>' + e(q.explain) + '</p>'
}
const css = `
*{box-sizing:border-box}
body{margin:0 auto;max-width:900px;padding:28px 20px 60px;color:#142542;font:16px/1.72 "Microsoft YaHei",system-ui,sans-serif;background:#fff;overflow-wrap:anywhere}
h1,h2,h3,article p,ol,pre{margin:0 0 8px}
h1{font-size:27px;letter-spacing:.02em;line-height:1.4}
h2{font-size:19px;color:#1647b9;padding:15px 0 6px;border-bottom:2px solid #2354c4}
h3{display:flex;gap:12px;align-items:baseline;font-size:16px}
small,header p,.note,.file,footer{color:#475d78;font-size:14px}
h3 small{font-weight:400}
h3 span{margin-left:auto}
small.top{letter-spacing:.12em;color:#2354c4;font-weight:bold}
header{margin:22px 0}
article{padding:14px 0;border-bottom:1px solid #dae1ec}
article p,.step{white-space:pre-line}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 Consolas,"Microsoft YaHei",monospace;background:#f4f7fd;padding:12px}
ol{padding-left:28px}
li{margin:2px 0;padding-left:4px}
li::marker,.file,b,strong{color:#124cab;font-weight:650}
img{max-width:100%;max-height:360px;display:block;margin:12px 0}
.step{margin:8px 0}
.fields{display:grid;gap:8px 18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr))}
.line{display:inline-block;min-width:8em;border-bottom:1px solid #7588a2}
.fields div{break-inside:avoid}
footer{margin-top:24px}
.mode{font-size:14px;margin:0 12px 0 4px;padding:6px 0;display:inline-block;cursor:pointer}
input:checked+label{color:#11459c;font-weight:bold}
#questions:checked~.answers,#solutions:checked~.paper{display:none}
#both:checked~.answers{break-before:page}
@page{size:A4;margin:17mm}
@media print{input,.mode,.help{display:none}body{max-width:none;padding:0;font-size:10.5pt;line-height:1.58}pre{font-size:9.5pt}h1{font-size:17pt}h2{font-size:13pt}h3{font-size:11pt}small,header p,.note,.file,footer{font-size:9pt}header{margin:0 0 10px}article{padding:8px 0}h1,h2,h3,.file,.step b{break-after:avoid}.short,.step,li,img{break-inside:avoid}p,pre{widows:3;orphans:3}article p,ol,pre{margin-bottom:4px}img{max-height:70mm}}
`
// All dynamic strings are treated as text, including imported book content. No script, remote URL or grading key is loaded by the page.
export function printable(v: Kit) {
  const title = kitLabel(v) + ' · ' + v.title
  function render(key: boolean) {
    let previous = ''
    return v.items
      .map((q, i) => {
        const group = sectionOf(q)
        const header =
          group === previous
            ? ''
            : `<h2>${group} · ${v.items.filter((item) => sectionOf(item) === group).reduce((s, x) => s + x.points, 0)} 分</h2>`
        previous = group
        const source = q.personal
          ? q.personal.refs.map(refLabel).join(' / ')
          : q.kind === 'lab' && q.operation
            ? '本机第 ' + pad(q.operation.n) + ' 套'
            : q.label || q.origin?.focus || topics[q.topic]
        return (
          header +
          `<article class="${q.kind === 'choice' || q.kind === 'fill' ? 'short' : 'long'}"><h3>${pad(i + 1)} <small>${e(source)}</small><span>${q.points} 分</span></h3>${key ? solution(q) : prompt(q)}</article>`
        )
      })
      .join('')
  }
  const words = v.local ? '个人资料组卷，仅供本机学习。' : '公开配套练习，按考点编排。'
  const label = `<small class="top">NCRE　/　等考研习室</small>`
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${e(title)}</title><style>${css}</style></head>
<body>
<input id="questions" type="radio" name="mode" checked><label class="mode" for="questions">只看试题</label>
<input id="solutions" type="radio" name="mode"><label class="mode" for="solutions">答案与解析</label>
<input id="both" type="radio" name="mode"><label class="mode" for="both">试题和解析</label>
<p class="help">选好要打印的内容，按 Ctrl + P 打印或保存为 PDF。试题和解析都在此文件中。</p>
<section class="paper"><header>${label}<h1>${e(title)}</h1><p>120 分钟　·　100 分　·　${v.items.length} 题　　日期 ___________　得分 _______</p><p>${words}${v.sub === 'wps' ? '请在 WPS 中操作并逐步自评。' : ''}${e(v.substitutions.join('。'))}${v.substitutions.length ? '。' : ''}</p></header>${render(false)}</section>
<section class="answers"><header>${label}<h1>${e(title)} · 参考解析</h1><p>${words}分数仅供自测。${e(v.tip)}</p></header>${render(true)}</section>
<footer>等考研习室　/　${e(title)}　·　${v.local ? '个人练习文件，请勿公开分享。' : '配套练习，请以考试机构发布的大纲为准。'}</footer></body></html>`
}
export function publicSheets(sub: Subject) {
  return Array.from({ length: kitCount(sub) }, (_, i) => {
    const v = kit(sub, i + 1)
    return {
      path:
        '分套试卷/' + (sub === 'wps' ? '二级WPS' : '三级嵌入式') + '-' + pad(v.n) + '-' + v.title + '.html',
      html: printable(v),
    }
  })
}
