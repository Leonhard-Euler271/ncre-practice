import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  BookOpen,
  Files,
  Search,
  Download,
  BookOpenCheck,
  LibraryBig,
  ListFilter,
  RotateCcw,
  Paperclip,
  GraduationCap,
  Play,
  ExternalLink,
  BookmarkCheck,
  AlertCircle,
} from 'lucide-preact'
import { LibraryDoor } from './library'
import { useApp } from '../app-state'
import { PageHeading, ToggleStar, Note, Empty } from './common'
import { OutLink, SourceSteps } from './source'
import { archiveLink, collections, fromGroup, sheetMatch, sourceMode, type Collection } from '../bank/archive'
import {
  archiveTypes,
  evidence,
  manuals,
  originText,
  sourceLabel,
  sources,
  sourceURL,
  type Linked,
  type Source,
} from '../bank/archive/sources'
import { topics, kinds, subjects, letters, pad, syllabusTopics, type Subject } from '../core/model'
import { type Course } from '../core/state'
import { download, downloadLab, labsZip } from '../core/files'
import { guideHTML } from '../core/handbook'

function guide(sub: Subject, g?: Collection) {
  download(
    (g?.title || subjects[sub].short) + '-历年题解.html',
    guideHTML(sub, g?.id),
    'text/html;charset=utf-8',
  )
}
function compared(q: Linked, c: Course) {
  const r = c.sheets?.[q.id]
  if (!r?.checked) return ''
  if (!r.values.some((s) => s.trim())) return '已读'
  return sheetMatch(q.origin, r.values).every(Boolean) ? '相符' : '待复核'
}
const manualLinks = {
  wps: [manuals.word, manuals.sheet, manuals.slides],
  embedded: [manuals.arm, manuals.chip, manuals.os, manuals.compiler, manuals.cases],
}
const clean = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
function filterText(q: Linked) {
  return clean(
    [
      originText(q.origin),
      q.stem,
      q.explain,
      topics[q.topic],
      kinds[q.kind],
      q.kind === 'lab'
        ? q.steps.map((s) => s.text + ' ' + s.hint).join(' ')
        : q.kind === 'choice'
          ? q.options.join(' ')
          : q.fields.map((f) => f.prompt).join(' '),
    ].join(' '),
  )
}
function Provenance({ group: g }: { group: Collection }) {
  return (
    <details class="a-provenance">
      <summary>查看 {g.refs.length} 个来源与收录说明</summary>
      <p>{g.note}</p>
      {g.refs.map((ref) => {
        const s: Source = sources[ref]
        return (
          <div key={ref}>
            <OutLink url={s.url} label={s.name} />
            {s.pdf && <OutLink url={s.pdf} label="原始 PDF" />}
            <p>{s.note}</p>
          </div>
        )
      })}
    </details>
  )
}
function GroupMark({ g, items = g.items }: { g: Collection; items?: Linked[] }) {
  const types = [...new Set(items.map((q) => evidence(q.origin)))]
  const type = types.includes(g.type) ? g.type : types[0]
  const Icon = { official: GraduationCap, paper: Files, recall: BookmarkCheck, lesson: Play }[type]
  return (
    <div class={'a-group-mark ' + type}>
      <span>
        <Icon size={16} />
        {types.length > 1 ? '回忆与讲解' : archiveTypes[type]}
      </span>
      <span>{g.date}</span>
    </div>
  )
}
function countItems(qs: Linked[]) {
  return Object.entries(kinds)
    .map(([k, name]) => ({ n: qs.filter((q) => q.kind === k).length, name }))
    .filter((v) => v.n)
    .map((v) => v.name.slice(0, -1) + ' ' + v.n)
    .join('　')
}
function GroupCard({ g, items, filtered }: { g: Collection; items: Linked[]; filtered: boolean }) {
  const { course, launch } = useApp()
  const seen = items.filter((q) => compared(q, course)).length
  const practiced = items.filter((q) => course.progress[q.id]).length
  const next = items.find((q) => !compared(q, course)) ?? items[0]
  const labs = items.filter((q) => q.kind === 'lab')
  return (
    <section class={'a-collection card ' + (g.type === 'official' ? 'authority' : '')}>
      <GroupMark g={g} items={items} />
      <h2>
        <a href={archiveLink(next)}>{g.title}</a>
      </h2>
      <div class="a-tally">
        {countItems(items)} <span>·</span> 对照 {seen}/{items.length} <span>·</span> 已练 {practiced}
      </div>
      {filtered ? (
        <div class="a-found">
          {items.map((q) => (
            <a key={q.id} href={archiveLink(q)}>
              <span>{q.origin.locator}</span>
              <b>{q.origin.focus}</b>
              <ChevronRight size={15} />
            </a>
          ))}
        </div>
      ) : (
        <p class="a-blurb">{g.note}</p>
      )}
      <div class="a-actions">
        <a class={'btn small ' + (g.type === 'official' ? 'primary' : 'soft')} href={archiveLink(next)}>
          {seen && seen < items.length ? '继续对照' : '查看题解'}
          <ArrowRight size={15} />
        </a>
        <button
          class="btn outline small"
          onClick={() => launch(items, (filtered ? '筛选变式 · ' : '配套练习 · ') + g.title)}
        >
          练习 {items.length} 题
        </button>
        {labs.length > 0 && (
          <button
            class="link"
            title="批量下载本组练习素材"
            onClick={() => labsZip(labs, g.title + '-练习素材')}
          >
            <Paperclip size={15} />
            素材 {labs.length} 份
          </button>
        )}
      </div>
      <Provenance group={g} />
    </section>
  )
}
const primaryTypes = Object.entries(archiveTypes)
export function Archive() {
  const { route, sub, patch, course, launch, switchSession } = useApp()
  const [search, query] = useState('')
  const [type, setType] = useState('')
  const [year, setYear] = useState('')
  const [topic, setTopic] = useState('')
  const [status, setStatus] = useState('')
  const all = collections.filter((g) => g.subject === sub)
  const years = Array.from(new Set(all.map((g) => g.year))).sort((a, b) => b - a)
  const items = all.flatMap((g) => g.items)
  const group = fromGroup(Number(route.arg.split('-')[0]))
  const id = group ? route.arg.slice(String(group.id).length + 1) : ''
  // Deep links from the guides also work on the first visit, before a subject has been chosen.
  useEffect(() => {
    if (group && group.subject !== sub && location.hash === '#archive/' + route.arg)
      patch({ subject: group.subject })
  }, [route.arg])
  if (group && group.subject !== sub) return <p>正在打开题解…</p>
  if (course.current?.mode === 'exam')
    return (
      <section class="card">
        <Empty
          title="模拟考试正在计时"
          hint="本场考试结束后可继续查阅本科目的题解与对照记录。"
          button="回到考场"
          click={switchSession}
        />
      </section>
    )
  if (group)
    return <Reader key={group.id} g={group} q={group.items.find((q) => q.id === id) ?? group.items[0]} />
  function clear() {
    query('')
    setType('')
    setYear('')
    setTopic('')
    setStatus('')
  }
  const needle = clean(search)
  const filtered = !!(needle || year || topic || status || type)
  const shown = all
    .filter((g) => !year || String(g.year) === year)
    .map((g) => ({
      g,
      items: g.items.filter(
        (q) =>
          (!type || evidence(q.origin) === type) &&
          (!topic || q.topic === topic) &&
          (!needle || filterText(q).includes(needle)) &&
          (!status ||
            (status === 'star'
              ? course.stars.includes(q.id)
              : status === 'new'
                ? !compared(q, course)
                : compared(q, course) === '待复核')),
      ),
    }))
    .filter((x) => x.items.length)
  const results = shown.flatMap((x) => x.items)
  const reviewed = items.filter((q) => compared(q, course)).length
  const needsReview = items.filter((q) => compared(q, course) === '待复核').length
  return (
    <div class="stack archive">
      <PageHeading
        title="历年题解"
        subtitle="在来源页读原题，回来核对答案。再用相同考点的自编变式检验掌握情况。"
      >
        <button class="btn outline" onClick={() => guide(sub)}>
          <Download size={16} />
          下载科目讲义
        </button>
      </PageHeading>
      <LibraryDoor compact />
      <section class="a-intro card">
        <div class="a-intro-top">
          <div class="a-top-icon">
            <LibraryBig size={28} />
          </div>
          <div class="flex1">
            <h2>
              {all.length} 组资料 · {items.length} 则题解
            </h2>
            <p>
              {sub === 'wps'
                ? '80 道单选可对照原题号，47 个操作场景有练习素材。'
                : '含 2 组逐题对照和 3 组旧题选读，综合题按 20 空逐项推演。'}
            </p>
          </div>
          <div class="a-metric">
            <b>
              {reviewed}
              <small> / {items.length}</small>
            </b>
            <span>已对照</span>
          </div>
          <button
            class="a-metric"
            aria-pressed={status === 'wrong'}
            onClick={() => setStatus(status === 'wrong' ? '' : 'wrong')}
          >
            <b>{needsReview}</b>
            <span>
              待复核 <ChevronRight size={13} />
            </span>
          </button>
        </div>
        <details>
          <summary>资料年份、答案和练习如何区分</summary>
          <p>
            考试院公开的是样题。第三方旧题按来源刊载或标注时间整理，讲解目录和考后回忆只用来定位主题，均未核实为完整的正式考试卷。个别网站可能变更页面、要求登录或限制访问。
          </p>
          <p>
            来源题号、选项字母及推导供查阅。蓝色按钮可打开外部题源，原题全文和原始素材由原网站提供。站内练习是独立编写的变式，数据、选项和答案可能不同。讲义、练习和自制素材均可离线使用。
          </p>
          <p>
            对照结果只用于本页复核。变式答题计入学习记录与错题本，两者共用收藏、笔记。日期筛选只列本科目已收录的年份。
          </p>
          <div class="a-manuals">
            {manualLinks[sub].map((m) => (
              <OutLink url={m.url} label={m.name} />
            ))}
          </div>
        </details>
      </section>
      <div class="a-filters card">
        <div class="a-tools">
          <label class="a-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="搜索历年题解"
              placeholder={sub === 'wps' ? '搜考点、题号或场景，如 快递' : '搜考点、题号或场景，如 UART'}
              maxLength={70}
              value={search}
              onInput={(e) => query(e.currentTarget.value)}
            />
          </label>
          <select aria-label="资料年份" value={year} onChange={(e) => setYear(e.currentTarget.value)}>
            <option value="">全部年份</option>
            {years.map((y) => (
              <option value={String(y)}>{y} 年</option>
            ))}
          </select>
          <select aria-label="考点模块" value={topic} onChange={(e) => setTopic(e.currentTarget.value)}>
            <option value="">全部考点</option>
            {syllabusTopics[sub].map((t) => (
              <option value={t}>{topics[t]}</option>
            ))}
          </select>
          <select aria-label="对照状态" value={status} onChange={(e) => setStatus(e.currentTarget.value)}>
            <option value="">全部状态</option>
            <option value="new">未对照</option>
            <option value="wrong">待复核</option>
            <option value="star">已收藏</option>
          </select>
        </div>
        <div class="a-choices" role="group" aria-label="资料类型">
          <button aria-pressed={!type} onClick={() => setType('')}>
            全部资料
          </button>
          {primaryTypes
            .filter(([k]) => all.some((g) => g.type === k))
            .map(([k, v]) => (
              <button aria-pressed={type === k} onClick={() => setType(k)}>
                {v}
              </button>
            ))}
          {filtered && (
            <button onClick={clear}>
              <RotateCcw size={13} />
              清除筛选
            </button>
          )}
          <span class="caption right" role="status">
            {shown.length} 组 · {results.length} 题
          </span>
        </div>
      </div>
      {filtered && results.length > 0 && (
        <div class="align gap12 wrap">
          <span class="caption">
            <ListFilter size={14} /> 点击题名直接定位到解析。
          </span>
          <button class="btn soft small right" onClick={() => launch(results, '历年题解 · 筛选变式')}>
            练习筛选出的 {results.length} 题 <ArrowRight size={15} />
          </button>
        </div>
      )}
      <div class="a-collections">
        {shown.map(({ g, items }) => (
          <GroupCard key={g.id} g={g} items={items} filtered={filtered} />
        ))}
      </div>
      {!shown.length && (
        <section class="card">
          <Empty
            title="没有符合条件的资料"
            hint="可清除筛选，或尝试其他年份、考点和关键词。"
            button="查看全部资料"
            click={clear}
          />
        </section>
      )}
    </div>
  )
}

function Reader({ g, q }: { g: Collection; q: Linked }) {
  const { course, launch } = useApp()
  const [find, setFind] = useState('')
  const [mobileIndex, indexOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const index = g.items.indexOf(q)
  const checked = g.items.filter((x) => compared(x, course)).length
  const trouble = g.items.filter((x) => compared(x, course) === '待复核')
  const needle = clean(find)
  const selected = g.items.filter((x) => !needle || filterText(x).includes(needle))
  useEffect(() => {
    const list = ref.current
    const active = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && active) list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2
  }, [q.id, mobileIndex])
  const adjacent = (delta: number) => {
    const other = g.items[index + delta]
    return other ? (
      <a class="btn outline small" href={archiveLink(other)}>
        {delta === -1 ? (
          <>
            <ArrowLeft size={14} />
            上一题
          </>
        ) : (
          <>
            下一题
            <ArrowRight size={14} />
          </>
        )}
      </a>
    ) : (
      <a href="#archive" class="btn outline small">
        {delta === 1 ? '返回目录' : '资料目录'}
      </a>
    )
  }
  return (
    <div class="stack archive">
      <div class="a-read-header">
        <a class="link" href="#archive">
          <ArrowLeft size={16} />
          历年题解
        </a>
        <button class="link right" onClick={() => guide(g.subject, g)}>
          <Download size={15} />
          本组讲义
        </button>
        <button class="btn primary small" onClick={() => launch(g.items, g.title + ' · 配套练习')}>
          <Play size={14} />
          全组练习
        </button>
      </div>
      <div class="a-reader">
        <aside class={'card a-side ' + (mobileIndex ? 'expanded' : '')}>
          <div class="a-side-head">
            <GroupMark g={g} items={[q]} />
            <h1>{g.title}</h1>
            <div class="align wrap gap8">
              <span class="caption">
                已对照 {checked}/{g.items.length}
              </span>
              {trouble.length > 0 && (
                <button class="link" onClick={() => launch(trouble, '待复核考点 · 变式练习')}>
                  重练 {trouble.length} 个考点
                </button>
              )}
              <button
                class="link right a-catalog-toggle"
                aria-expanded={mobileIndex}
                onClick={() => indexOpen(!mobileIndex)}
              >
                {mobileIndex ? '收起题目' : '选题跳转'}
                <ListFilter size={16} />
              </button>
            </div>
          </div>
          <div class="a-index-body">
            <label class="a-search">
              <Search size={15} />
              <input
                type="search"
                aria-label="本组查找"
                placeholder="本组查找"
                maxLength={60}
                value={find}
                onInput={(e) => setFind(e.currentTarget.value)}
              />
            </label>
            <div class="a-index" ref={ref}>
              {selected.map((x) => {
                const status = compared(x, course)
                return (
                  <a
                    href={archiveLink(x)}
                    aria-current={x === q ? 'true' : undefined}
                    key={x.id}
                    onClick={() => indexOpen(false)}
                  >
                    <span>
                      <small>
                        {x.origin.locator} {course.stars.includes(x.id) ? ' · 已收藏' : ''}
                      </small>
                      <b>{x.origin.focus}</b>
                    </span>
                    {status === '待复核' ? (
                      <AlertCircle class="bad" size={16} aria-label={status} />
                    ) : status ? (
                      <CheckCircle2 class="good" size={16} aria-label={status} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                  </a>
                )
              })}
              {!selected.length && <p class="caption">没有匹配结果</p>}
            </div>
          </div>
          <Provenance group={g} />
        </aside>
        <div class="a-content">
          <section class="card a-main">
            <div class="a-page-controls">
              {adjacent(-1)}
              <span>
                {pad(index + 1)} / {pad(g.items.length)}
              </span>
              {adjacent(1)}
            </div>
            <OriginPanel key={q.id} q={q} g={g} />
            <div class="a-page-controls bottom">
              {adjacent(-1)}
              <span>
                {pad(index + 1)} / {pad(g.items.length)}
              </span>
              {adjacent(1)}
            </div>
          </section>
          <div class="card a-notes">
            <Note id={q.id} />
          </div>
        </div>
      </div>
    </div>
  )
}

function OriginPanel({ q, g }: { q: Linked; g: Collection }) {
  const { course, edit, launch } = useApp()
  const o = q.origin,
    source: Source = sources[o.source],
    row = course.sheets?.[q.id]
  const values = row?.values ?? o.fields.map(() => '')
  const show = !!row?.checked
  const has = values.some((x) => x.trim())
  const matches = sheetMatch(o, values)
  const lab = q.kind === 'lab'
  const practice = () => launch([q], o.focus + ' · ' + (lab ? '配套实操' : '配套变式'))
  const update = (values: string[], checked: boolean) =>
    edit((c) => ({ ...c, sheets: { ...c.sheets, [q.id]: { values, checked } } }))
  const input = (i: number, v: string) => {
    if (!show)
      update(
        values.map((x, j) => (j === i ? v : x)),
        false,
      )
  }
  const correct = matches.filter(Boolean).length
  return (
    <>
      <div class="align gap8 wrap a-ref-label">
        <span class="badge pale">{topics[q.topic]}</span>
        <span class="caption">{sourceLabel(o)}</span>
        <span class="right">
          <ToggleStar id={q.id} />
        </span>
      </div>
      <h2 class="a-focus">{o.focus}</h2>
      <div class="a-cite">
        <div class="flex1">
          <b>{source.name}</b>
          <p>{source.note}</p>
        </div>
        <div class="a-cite-buttons">
          <a class="btn soft small" href={sourceURL(o)} target="_blank" rel="noopener noreferrer">
            {o.part ? '打开分集' : lab && !o.steps ? '查看出处' : '打开原题'} <ExternalLink size={14} />
          </a>
          {source.pdf && <OutLink label="发布页" url={source.url} />}
        </div>
      </div>
      {lab ? (
        <>
          <h3>{o.steps ? '原题操作讲解' : '题源与考点'}</h3>
          <SourceSteps o={o} />
          {!show ? (
            <button class="link a-seen" onClick={() => update([], true)}>
              <Check size={15} />
              标记已读
            </button>
          ) : (
            <span class="good a-seen">
              <CheckCircle2 size={15} /> 已读
            </span>
          )}
        </>
      ) : (
        <form
          class="a-sheet"
          onSubmit={(e) => {
            e.preventDefault()
            if (!show) update(values, true)
          }}
        >
          <h3>原题对照卡</h3>
          <p class="a-description">
            在新标签页查看题干，按原题{q.kind === 'choice' ? '选项字母' : '空号'}填写。
            {q.kind === 'case' ? '十六进制可带 0x。' : ''}可直接查看解析，记录与练习得分分开。
          </p>
          {q.kind === 'choice' ? (
            <div class="a-letters" role="group" aria-label="原题选项">
              {letters.map((l) => (
                <button
                  type="button"
                  aria-pressed={values[0] === l}
                  disabled={show}
                  class={show && o.fields[0].answers[0] === l ? 'hit' : show && values[0] === l ? 'miss' : ''}
                  onClick={() => input(0, l)}
                >
                  {l}
                  {show && o.fields[0].answers[0] === l && <Check size={16} />}
                </button>
              ))}
            </div>
          ) : (
            <div class={'a-fields ' + (q.kind === 'case' ? 'a-long' : '')}>
              {o.fields.map((f, i) => (
                <div class="a-field">
                  <label>
                    <span>
                      {q.kind === 'case' ? pad(i + 1) + '　' : ''}
                      {f.prompt}
                      {show && values[i].trim() && (
                        <b class={matches[i] ? 'good' : 'bad'}>　{matches[i] ? '相符' : '待复核'}</b>
                      )}
                    </span>
                    <input
                      type="text"
                      aria-label={q.kind === 'case' ? '第 ' + (i + 1) + ' 空' : f.prompt}
                      readOnly={show}
                      maxLength={160}
                      value={values[i]}
                      autoComplete="off"
                      spellcheck={false}
                      placeholder={
                        f.mode === 'hex'
                          ? '十六进制'
                          : f.mode === 'number'
                            ? '数值'
                            : f.mode === 'exact'
                              ? '区分大小写'
                              : '填写答案'
                      }
                      onInput={(e) => input(i, e.currentTarget.value)}
                    />
                  </label>
                  {show && (
                    <div class="a-card-answer">
                      <b>对照值　{f.answers[0]}</b>
                      {q.kind === 'case' && <p>{f.why}</p>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!show ? (
            <div class="align gap12 wrap">
              <button type="submit" class="btn primary small">
                <BookOpen size={16} />
                {has ? '核对并看解析' : '直接看解析'}
              </button>
              <span class="caption">答案自动保存在本机</span>
            </div>
          ) : (
            <>
              <div class="a-key" role="status">
                <div>
                  <b>
                    {sourceMode(o)}
                    {q.kind === 'choice' ? '　' + o.fields[0].answers[0] : ''}
                  </b>
                  {has && (
                    <p class={correct === o.fields.length ? 'good' : 'warn'}>
                      {q.kind === 'choice'
                        ? correct
                          ? '答案相符'
                          : '待复核'
                        : '相符 ' + correct + '/' + o.fields.length + ' 空'}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  class="link"
                  onClick={() =>
                    update(
                      o.fields.map(() => ''),
                      false,
                    )
                  }
                >
                  <RotateCcw size={14} />
                  重新作答
                </button>
              </div>
              <SourceSteps o={o} />
            </>
          )}
        </form>
      )}
      <div class="a-variant">
        <div class="align gap10 wrap">
          <h3>
            <BookOpenCheck size={18} />
            {lab ? '配套实操' : '配套变式'}
          </h3>
          <span class="caption">
            {course.progress[q.id]
              ? '最近 ' + course.progress[q.id].last + '/' + q.points + ' 分'
              : '还未练习'}
          </span>
        </div>
        <p>{lab ? q.stem : '独立编写的同考点练习，题目与答案以练习页为准。可离线作答，结果计入学习记录。'}</p>
        {lab && (
          <p class="caption">
            {q.file} · {q.topic === 'sheet' ? '附公式参考，格式等需自评' : '按步骤自评'}
          </p>
        )}
        <div class="a-actions">
          <button class="btn primary small" onClick={practice}>
            {lab ? '开始实操' : '练一道变式'}
            <ArrowRight size={15} />
          </button>
          {lab && (
            <button class="btn outline small" onClick={() => downloadLab(q, false)}>
              <Download size={15} />
              下载素材
            </button>
          )}
          {lab && q.topic === 'sheet' && (
            <button class="link" onClick={() => downloadLab(q, true)}>
              公式参考
            </button>
          )}
        </div>
        {lab && (
          <details class="a-instructions">
            <summary>展开 4 步实操详解与验收方法</summary>
            <ol class="o-guide">
              {q.steps.map((s) => (
                <li>
                  <b>{s.text}</b>
                  <p>{s.hint}</p>
                </li>
              ))}
            </ol>
            <p class="a-verdict">
              <b>验收　</b>
              {q.explain}
            </p>
          </details>
        )}
        {!lab && g.type === 'paper' && (
          <p class="caption">题源按原页编号收录，部分年份或答案仅为第三方标注。</p>
        )}
      </div>
    </>
  )
}
