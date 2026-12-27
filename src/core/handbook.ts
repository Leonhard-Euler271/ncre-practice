import { archiveLabs, archiveKey, collections, sourceMode, groupType } from '../bank/archive'
import {
  groups,
  archiveTypes,
  evidence,
  sourceLabel,
  sourceURL,
  sources,
  sheetsAnswer,
  type Linked,
} from '../bank/archive/sources'
import { subjects, letters, topics, pad, type Subject } from './model'
export const fileMap = archiveLabs.flatMap((q) =>
  [false, true]
    .filter((done) => !done || q.topic === 'sheet')
    .map((done) => ({
      path: archiveKey(q, done).slice(8),
      name: (done ? '公式参考/' : '实操素材/') + q.file,
    })),
)
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const url = (u: string, label: string) =>
  `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
const p = (s: string) => '<p>' + esc(s) + '</p>'
const listing = (a: string[]) => '<ol>' + a.map((s) => '<li>' + s + '</li>').join('') + '</ol>'
const palette = `
*{box-sizing:border-box}html{background:#edf1f6;color:#142943;font:16px/1.76 "Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif}body{max-width:54rem;margin:1.8rem auto;padding:0 1rem}
.cover,section{background:white;border:1px solid #e0e7f0;border-radius:18px;margin-bottom:1.2rem;padding:clamp(17px,4vw,40px)}
a{color:#204fbc;text-decoration-thickness:1px;text-underline-offset:3px;overflow-wrap:anywhere}
h1,h2,h3,p,ul,ol{margin:0}p{margin:.4em 0}h1{line-height:1.27;font-size:clamp(27px,4vw,38px);margin:.4em 0}
h2{line-height:1.4;margin:.4em 0 .5em}h3{font-size:1.12em;margin-bottom:.35em}li{margin:.35em 0}ol,ul{padding-left:1.6em}
.info,small{color:#4c617a;font-size:.88em}.tag{font-weight:700;color:#2355c5;font-size:.88em;letter-spacing:.05em}
.cover{border-top:7px solid #2857d0}.summary{display:flex;flex-wrap:wrap;gap:.4em 1.6em;border-block:1px solid #d1dfef;padding:1em 0;margin:1em 0}
nav{margin:1.25em 0 1em}nav a{display:flex;justify-content:space-between;gap:1em;padding:.45em 0;border-bottom:1px solid #e2e9f3;text-decoration:none;font-weight:600}
nav a span{flex-shrink:0;color:#506582;font-weight:400}.index{font-size:.92em;color:#425573;margin-bottom:.5em}
article{padding:1.2em 0 .6em;margin-top:1em;border-top:1px solid #d6e0ee;overflow-wrap:anywhere}
.exercise{margin-top:.8em;background:#f2f6fd;padding:.85em 1.1em;border-left:3px solid #94b6ef;border-radius:0 7px 7px 0}
.answers b,.key{color:#09674e}.notice{color:#844410;background:#fff5e5;padding:.5em .75em;border-radius:5px}
code,pre{font: .92em/1.55 Consolas,"Microsoft YaHei",monospace;white-space:pre-wrap;overflow-wrap:anywhere}
pre{padding:.6em 1em;background:#fff;border:1px solid #dbe4f0}
.optionlist{display:grid;grid-template-columns:1fr 1fr;gap:.15em 1.3em;font-size:.95em}
.source{font-size:.87em;color:#445b75}.steps li{padding-left:.35em}.steps li::marker,li::marker{font-weight:bold;color:#2753bc}
@media(max-width:560px){.optionlist{grid-template-columns:1fr}body{margin:.5rem auto;padding:0 .5rem}nav a{display:block}nav span{display:block}.exercise{padding:.6em .7em}}
@page{size:A4;margin:17mm 16mm 18mm}
@media print{
html{font-size:10.25pt;line-height:1.55;background:white;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{padding:0;margin:0;max-width:none}.cover,section{border:0;border-radius:0;padding:0;margin:0}section{break-before:page}
.cover{border-top:5pt solid #2857d0;padding-top:6mm}h1{font-size:25pt}nav{font-size:10pt}.summary{margin:3mm 0;padding:2.5mm 0}
nav a{padding:1.2mm 0}article{margin:0;padding:2.8mm 0}h2,h3,.tag,.index,.source,.keep{break-after:avoid}
p{orphans:2;widows:2}.brief,.exercise.small,li,.optionlist,pre,.notice,.answers p,.summary{break-inside:avoid}
.exercise{margin:1.5mm 0 0;padding:1mm 3mm}article p{margin:1mm 0}h3{margin-bottom:1mm}.back{display:none}
}
`
function entry(q: Linked, i: number) {
  const o = q.origin,
    kind = q.kind
  const key = sheetsAnswer(o)
  const byPart =
    kind === 'case'
      ? listing(
          o.fields.map(
            (f) => `<b>${esc(f.prompt)}　<span class="key">${esc(f.answers[0])}</span></b>　${esc(f.why)}`,
          ),
        )
      : ''
  const source = `<div class="source">${pad(i + 1)}　${esc(topics[q.topic])}　·　${archiveTypes[evidence(o)]}　·　${url(sourceURL(o), sourceLabel(o) + ' ↗')}　·　${sourceMode(o)}</div><h3>${esc(o.focus)}${key && kind !== 'case' ? '　<span class="key">' + esc(key) + '</span>' : ''}</h3>${p(o.reasoning)}${o.caution ? '<p class="notice"><b>核对提示　</b>' + esc(o.caution) + '</p>' : ''}${o.steps ? '<div class="steps">' + listing(o.steps.map(esc)) + '</div>' : ''}${byPart}`
  const work =
    kind === 'choice'
      ? `<div class="optionlist">${q.options.map((v, i) => '<div>' + letters[i] + '　' + esc(v) + '</div>').join('')}</div><p class="answers"><b>变式答案　${letters[q.answer]}</b>　${esc(q.explain)}</p>`
      : kind === 'lab'
        ? `<div class="steps">${listing(q.steps.map((s) => '<b>' + esc(s.text) + '</b>' + p(s.hint)))}</div><p class="answers"><b>验收　</b>${esc(q.explain)}</p>`
        : `${q.code ? '<pre>' + esc(q.code) + '</pre>' : ''}${q.program ? '<pre>' + esc(q.program).replace(/\{\{(\d+)\}\}/g, '【$1】') + '</pre>' : ''}<div class="answers">${listing(q.fields.map((f) => esc(f.prompt) + '　<b>' + esc(f.answers[0]) + '</b>' + (kind === 'case' ? p(f.why) : '')))}</div>${p(q.explain)}`
  return `<article id="${q.id}" class="${kind === 'choice' || kind === 'fill' || (kind === 'lab' && !o.steps) ? 'brief' : ''}">${source}<div class="exercise ${kind === 'lab' ? 'small' : ''}"><div class="tag">${kind === 'lab' ? '配套实操　' + esc(q.file) : '自编变式'}</div>${p(q.stem)}${work}</div></article>`
}
export function guideHTML(sub: Subject, group?: number) {
  const entries = collections.filter((g) => g.subject === sub && (!group || g.id === group))
  const total = entries.flatMap((g) => g.items)
  const title = (group ? groups[group].title : subjects[sub].short) + ' · 历年题解'
  const nav = entries
    .map(
      (g, i) =>
        `<a href="#s${g.id}">${pad(i + 1)}　${esc(g.title)} <span>${g.date}　·　${g.items.length} 题</span></a>`,
    )
    .join('')
  const highlights =
    sub === 'wps'
      ? ['论文排版与自动目录', '员工绩效与工龄', '光盘行动与母版导航', '快递分区与续重', '广州文化与分节']
      : [
          '立即数扩展的限定条件',
          '数码管逐段编码',
          '图像传输、GPIO 与矩阵键盘',
          '条件码和更新标志',
          '机械控制器、UART 与 Timer0',
        ]
  const links = highlights
    .map((focus) => total.find((q) => q.origin.focus === focus))
    .filter((q) => q !== undefined)
    .map((q) => '<a href="#' + q.id + '">' + esc(q.origin.focus) + '</a>')
    .join('　 /　')
  const extra = group
    ? ''
    : `<div class="exercise"><h3>建议练习顺序</h3>${
        sub === 'wps'
          ? '<p>从目录第一组进入，先答两份各 10 题的官方单选。再按文字、表格和演示任选一个场景，下载同名文件。上机结束后对照四个操作步骤，试着更换一个值或更新一次域。</p><p>建议复查公式中的相对与绝对引用、各节页码、封面和内容页的母版差异。可先用快递和广州主题做一次限时练习。</p>'
          : '<p>先做第一组的 40 道选择和 20 道双空题。记录不确定的位宽、端序、条件码与时间单位。再对照两道综合题，由已知条件画出端口位图和时钟分频链，逐空核算。</p><p>复练时把题中的十进制与二进制容量单位分开，把有效载荷与线路帧长分开。在第 2 组旧卷中注意汇编拼写和寄存器编码，遇到答案争议优先看推导。</p>'
      }
  <p class="index"><b>重点题目　</b>${links}</p></div>`
  const body = entries
    .map(
      (
        g,
        i,
      ) => `<section id="s${g.id}"><div class="tag">${pad(i + 1)}　/　${groupType(g)}　·　${g.date}　·　${g.items.length} 题</div><h2>${esc(g.title)}</h2>
 <p class="info">${esc(g.note)}</p><p class="index">资料　${g.refs.map((id) => url(sources[id].url, sources[id].name)).join('　／　')}</p>
 ${g.items.map(entry).join('')}<p class="back"><a href="#top">返回目录 ↑</a></p></section>`,
    )
    .join('')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${palette}</style></head>
 <body id="top"><header class="cover"><div class="tag">等考研习室　/　NCRE PRACTICE　·　${subjects[sub].level} ${subjects[sub].code}</div><h1>${esc(title)}</h1><p>${subjects[sub].name}</p>
 <div class="summary"><b>${entries.length} 组资料</b><b>${total.length} 则题解</b><b>${total.length} 道配套练习</b>${url('https://leonhard-euler271.github.io/ncre-practice/#archive/' + (group ?? entries[0].id), '在线对照作答 ↗')}</div>
 <p><b>使用方法　</b>点击蓝色题号打开外部来源，按来源题号或讲解主题阅读。标题旁的答案用于对照题源。蓝底练习为本站另编，选项、数据和答案独立。两者一一对应，题库数量只统计练习一次。</p>
 <p>官方部分为教育部教育考试院公开样题。其余资料可能是旧题选编、考后回忆或讲解目录。日期按各组注明的口径使用，不能据此确定正式考试场次。原题全文、原素材与视频由来源站点提供，外链需联网。</p>
 <nav>${nav}</nav>${extra}
 <p class="info">${sub === 'wps' ? '操作讲解由本站整理。WPS 素材包的“历年专题”内有对应的自编文件和表格公式参考。具体菜单位置可能随版本不同。' : '旧题主要按经典 ARM 和 μC/OS-II 语境解答。遇到单位、版本或排印差异，先读核对提示，再看逐空推导。'}</p>
 <p class="info">独立学习资料　·　${url('https://github.com/Leonhard-Euler271/ncre-practice', '项目与勘误')}　·　${url('https://ncre.neea.edu.cn/html1/category/1507/848-1.htm', '考试院试题选登')}</p></header>${body}</body></html>`
}
