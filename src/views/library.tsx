import { useState, useRef } from 'preact/hooks'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Printer,
  BookOpenCheck,
  BookCopy,
  ChevronRight,
  CirclePlay,
  Clock3,
  FolderOpen,
  ListFilter,
  Monitor,
  Search,
  Timer,
  Upload,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  BookMarked,
} from 'lucide-preact'
import { go, stats, useApp } from '../app-state'
import { kit, kitCount, kitLabel, kitUrl, archiveVolume, type Kit } from '../bank/library'
import { sectionOf } from '../bank'
import { installed, library, loadFile, disconnect, personalOf, fromVolume } from '../bank/personal'
import { volumes, type Volume, type LocalItem, refLabel } from '../core/pack'
import { type Subject, subjects, pad, range, topics, syllabusTopics, kinds } from '../core/model'
import { isWrong } from '../core/state'
import { answerText } from '../core/grading'
import { PageHeading, Meter, SectionTitle } from './common'
import { printable } from '../core/print-kit'
import { download } from '../core/files'
import { Figure, BookLinks } from './figures'
import { Compare } from './compare'

function localLink(anchor = '') {
  return library.embedded && location.protocol === 'file:'
    ? './资料导航.html' + (anchor ? '#' + anchor : '')
    : ''
}
function Materials({ anchor = '', label = '打开资料导航' }: { anchor?: string; label?: string }) {
  const link = localLink(anchor)
  return link ? (
    <a href={link} class="btn soft" target="_blank" rel="noopener">
      <FolderOpen size={16} />
      {label}
    </a>
  ) : null
}
export function LibraryDoor({ compact = false }: { compact?: boolean }) {
  const { sub } = useApp()
  const mine = personalOf(sub)
  return (
    <button class={'library-door ' + (compact ? 'compact' : '')} onClick={() => go('library', sub)}>
      <span class="l-door-art">
        <BookCopy size={23} />
      </span>
      <span>
        <strong>套卷训练{installed() && <small>个人版</small>}</strong>
        <span>
          {kitCount(sub)} 套{sub === 'wps' ? '上机专题' : '嵌入式专题'} ·{' '}
          {mine.length
            ? '本机 ' + (mine.length + (sub === 'wps' ? library.labs.length : 0)) + ' 题'
            : '计时练习与本机题库'}
        </span>
      </span>
      <ChevronRight class="right" size={19} />
    </button>
  )
}
const tagOf = (sub: Subject, tab: string) => sub + (tab ? '-' + tab : '')
function LocalTools() {
  const { confirm, sub } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const act = async (load?: File) => {
    setBusy(true)
    setError('')
    try {
      if (load) await loadFile(load)
      else await disconnect()
      location.replace('#library/' + tagOf(sub, load ? 'mine' : ''))
      location.reload()
    } catch (e) {
      setError((e as Error).message || '题库未更改，请检查文件和浏览器存储。')
      setBusy(false)
    }
  }
  return (
    <section class="card local-tools">
      <h2>
        <Monitor size={20} /> {installed() ? '本机题库已载入' : '在这里载入个人题库'}
      </h2>
      {installed() ? (
        <p>
          共 {library.items.length + library.labs.length} 道题。{library.items.length} 道知识题对应{' '}
          {library.items.reduce((n, q) => n + q.personal.refs.length, 0)} 条题目记录。
          {library.labs.length > 0 && (
            <span>
              另有 {library.labs.length} 个上机任务、{library.labs.reduce((n, q) => n + q.steps.length, 0)}{' '}
              个操作步骤。
            </span>
          )}
          {library.items.filter((q) => !!q.personal.review).length} 道待复核题不参与计分。
        </p>
      ) : (
        <p>
          选择整理工具生成的个人题库 JSON，即可按原题册检索、练习和复习。原书、试卷和 Office 文件不需要上传。
        </p>
      )}
      <div class="l-actions">
        <Materials />
        {localLink() && (
          <a
            class="btn soft"
            href={'./考点速查.html#' + (sub === 'wps' ? 'wps' : 'chapters')}
            target="_blank"
            rel="noopener"
          >
            <BookOpen size={16} />
            考点速查
          </a>
        )}
        {!library.embedded && !installed() && (
          <>
            <input
              ref={input}
              hidden
              type="file"
              accept=".json,application/json"
              aria-label="导入题库 JSON"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (f) void act(f)
              }}
            />
            <button class="btn primary" onClick={() => input.current?.click()} disabled={busy}>
              <Upload size={16} />
              {busy ? '正在检查题库…' : '选择题库 JSON'}
            </button>
            <a
              class="btn outline"
              href="https://github.com/Leonhard-Euler271/ncre-practice/blob/main/docs/COMPANION.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              <BookOpen size={16} />
              如何整理资料
            </a>
          </>
        )}
        {!library.embedded && installed() && (
          <button
            class="btn outline"
            disabled={busy}
            onClick={() =>
              confirm({
                title: '移除当前浏览器里的个人题库？',
                body: '将恢复到公开版及它原有的学习记录。个人练习记录会保留，重新导入相同题库后即可继续。不会删除电脑上的文件。',
                ok: '移除题库',
                danger: true,
                action: () => void act(),
              })
            }
          >
            移除本机题库
          </button>
        )}
      </div>
      {(error || library.error) && (
        <p class="l-warning" role="alert">
          {error || library.error}
        </p>
      )}
      <p class="caption">
        <ShieldCheck size={15} />{' '}
        {library.embedded
          ? '个人题库随本文件离线打开。原资料链接仅在本机路径有效。'
          : '题库仅存入当前浏览器的站点存储。'}
        个人版与公开版分别保存学习进度。清理浏览器前请导出学习记录，另存题库文件。
      </p>
    </section>
  )
}
function tabsFor(sub: Subject) {
  return [
    ['', '按套练习'],
    ['mine', '本机题库'],
    ...(sub === 'wps' ? [['compare', '文件对照']] : []),
    ...(personalOf(sub).some((q) => q.personal.review) ? [['audit', '疑题复核']] : []),
  ]
}
export function Library() {
  const { sub, route, session, switchSession } = useApp()
  const [target, tab = '', variant = ''] = route.arg.split('-')
  const ws = sub === 'wps'
  if (target && target !== sub && (target === 'wps' || target === 'embedded')) return null
  const no = Number(tab)
  if (Number.isInteger(no) && no > 0 && no <= kitCount(sub))
    return <PaperView key={route.arg} info={kit(sub, no, variant === 'local')} />
  const current = tab === 'book' ? 'mine' : tab
  return (
    <div class="stack l-room">
      <PageHeading
        title="套卷训练"
        subtitle={
          ws
            ? '按 16 套上机主题组卷。选择题分为公共基础和 WPS 应用，操作题配有练习文件。'
            : '按 6 个工程场景组卷。每套含 40 道单选、20 道双空填空和 1 道综合题。'
        }
      >
        <div class="l-actions">
          {localLink() && (
            <a
              class="btn soft"
              href={'./考点速查.html#' + (sub === 'wps' ? 'wps' : 'chapters')}
              target="_blank"
              rel="noopener"
            >
              <BookOpen size={16} />
              考点速查
            </a>
          )}
          <Materials />
        </div>
      </PageHeading>
      <div class="l-tabs" aria-label="套卷训练栏目">
        {tabsFor(sub).map(([id, name]) => (
          <button aria-pressed={id === current} onClick={() => go('library', tagOf(sub, id))}>
            {name}
          </button>
        ))}
      </div>
      {session && (
        <button class="resume" onClick={switchSession}>
          <span class="align gap8">
            <CirclePlay size={18} />
            {session.title}
          </span>
          <span>继续作答</span>
        </button>
      )}
      {tab === 'compare' && ws ? (
        <Compare />
      ) : tab === 'mine' ? (
        <Books />
      ) : tab === 'book' &&
        Object.hasOwn(volumes, variant) &&
        fromVolume(variant as Volume, true)[0]?.subject === sub ? (
        <Reader key={variant} v={variant as Volume} />
      ) : tab === 'audit' ? (
        <Audit source={variant} />
      ) : (
        <Shelf key={sub} />
      )}
    </div>
  )
}
function Shelf() {
  const { sub, course } = useApp()
  const supported =
    sub === 'wps'
      ? fromVolume('w400').length > 0
      : range(6).some((i) => fromVolume(archiveVolume(i + 1), true).length === 61)
  const [local, pick] = useState(supported)
  const [filter, filterBy] = useState('')
  const [pending, todo] = useState(false)
  const sets = range(kitCount(sub)).map((i) => kit(sub, i + 1, local))
  const ws = sub === 'wps'
  const needle = normalize(filter)
  const match = sets.filter(
    (k) =>
      (!pending || stats(k.items, course).done < k.items.length) &&
      (/^\d+$/.test(needle)
        ? Number(needle) === k.n
        : normalize(
            [
              k.title,
              k.tip,
              pad(k.n),
              '第' + k.n + '套',
              ...(ws ? [] : embeddedTags[k.n - 1]),
              ...k.items.flatMap((q) => [
                q.stem,
                q.origin?.focus,
                q.kind === 'lab' ? q.steps.map((s) => s.text + ' ' + s.hint).join(' ') : q.explain,
              ]),
            ].join(' '),
          ).includes(needle)),
  )
  return (
    <>
      <div class="l-source-note">
        <div>
          <BookOpenCheck size={22} />
        </div>
        <div class="flex1">
          <b>{local ? (ws ? '本机选择题与上机任务' : '本机原卷与配套补题') : '公开配套卷'}</b>
          <p>
            {local
              ? ws
                ? '单选优先选自本机 400 题册。上机任务优先使用本机题目和素材，缺项用配套练习补齐。开卷前会列出补题。'
                : '按本机六套卷的顺序练习。遇到待复核题，以同考点的公开练习补足分值，开卷前可看到明细。'
              : ws
                ? '从公开题库编排 320 道不重复单选，配合历年专题中的 47 个操作任务。第 16 套补配一道文字练习。'
                : '前两套沿用历年专题中的配套变式，后四套按场景重新编写。练习记录与专项、错题本互通。'}
          </p>
        </div>
        {supported && (
          <div class="l-tabs small">
            {[true, false].map((b) => (
              <button aria-pressed={b === local} onClick={() => pick(b)}>
                {b ? '本机' : '公开'}
              </button>
            ))}
          </div>
        )}
      </div>
      <div class="l-filter">
        <label class="l-search">
          <Search size={17} />
          <input
            type="search"
            value={filter}
            onInput={(e) => filterBy(e.currentTarget.value)}
            placeholder={ws ? '找套号、函数或上机主题' : '找套号、场景或知识点'}
            aria-label="查找套卷"
          />
        </label>
        <button class="btn outline" aria-pressed={pending} onClick={() => todo(!pending)}>
          <ListFilter size={16} />
          未练完
        </button>
        <span class="caption">
          {match.length} / {sets.length} 套
        </span>
      </div>
      <div class="l-cards">
        {match.map((v) => {
          const prog = stats(v.items, course)
          return (
            <button class={'card kit-cover ' + sub} onClick={() => go('library', kitUrl(sub, v.n, v.local))}>
              <div class="kit-top">
                <span class="kit-no">{pad(v.n)}</span>
                <span>{v.local ? '本机组卷' : '配套练习'}</span>
                <ChevronRight class="right" size={18} />
              </div>
              <h2>{v.title}</h2>
              <div class="kit-tags">
                {ws
                  ? v.items
                      .filter((q) => q.kind === 'lab')
                      .map((q) => (
                        <span>
                          {q.operation
                            ? topics[q.topic] + ' · ' + q.steps.length + ' 步'
                            : (q.origin?.focus ?? '阅读指南 · 文字补练')}
                        </span>
                      ))
                  : embeddedTags[v.n - 1].map((t) => <span>{t}</span>)}
              </div>
              <div class="kit-prog">
                <Meter value={prog.pct} />
                <span>
                  {prog.done} / {prog.total} 题
                </span>
              </div>
            </button>
          )
        })}
      </div>
      {!match.length && (
        <p class="card l-empty">
          没有符合条件的套卷。
          <button
            class="link"
            onClick={() => {
              filterBy('')
              todo(false)
            }}
          >
            清除筛选
          </button>
        </p>
      )}
      {!installed() && <LibraryImport />}
    </>
  )
}
const embeddedTags = [
  ['指纹容量', '串口传输', '键盘扫描'],
  ['端口复用', 'PWM 定时', '系统启动'],
  ['数码管', '矩阵键盘', 'RS-485'],
  ['视频带宽', 'RTC 时钟', '低有效按键'],
  ['接近检测', '串口帧', '语音采样'],
  ['存储映射', '定时器', 'μC/OS-II'],
]
function LibraryImport() {
  const { sub } = useApp()
  return (
    <button class="card import-entry" onClick={() => go('library', sub + '-mine')}>
      <Monitor size={20} />
      <b>有本机题库？</b>
      <span>导入后按册别与原题号练习</span>
      <ArrowRight size={17} />
    </button>
  )
}

function PaperView({ info: v }: { info: Kit }) {
  const { launch, course, sub, switchSession, session } = useApp()
  const name = kitLabel(v),
    ws = sub === 'wps',
    summary = stats(v.items, course)
  const wrong = v.items.filter((q) => isWrong(q, course))
  const pending = v.items.filter((q) => !course.progress[q.id])
  const available = ws ? fromVolume('w400').length > 0 : fromVolume(archiveVolume(v.n), true).length === 61
  const parts = [...new Set(v.items.map(sectionOf))].map(
    (k) => [k, v.items.filter((q) => sectionOf(q) === k)] as const,
  )
  const sameSession =
    session && session.ids.length === v.items.length && session.ids.every((id, i) => id === v.items[i].id)
  return (
    <div class="stack l-room">
      <div class="l-actions">
        <button class="back" onClick={() => go('library', sub)}>
          <ArrowLeft size={16} />
          全部套卷
        </button>
        {available && (
          <button class="link right" onClick={() => go('library', kitUrl(sub, v.n, !v.local))}>
            切换到{v.local ? '公开配套' : '本机组'}卷 <ArrowRight size={15} />
          </button>
        )}
      </div>
      <section class="l-lead card">
        <div class="l-lead-top">
          <span class="badge pale">
            {subjects[sub].short} · 第 {pad(v.n)} 套
          </span>
          <span>
            <Timer size={15} />
            120 分钟 · 100 分
          </span>
        </div>
        <h1>{v.title}</h1>
        <p>{v.tip}</p>
        <div class="caption">
          {v.local
            ? ws
              ? '本机操作题请使用考生文件夹副本。步骤分值按练习分配，仅供自评。补练题用题内配套文件。'
              : '按本机原卷顺序练习，参考答案来自本机资料及配套校注。'
            : '本站编排的配套训练，含原创题或历年专题变式。'}{' '}
          已练 {summary.done} / {summary.total} 题。
        </div>
        {v.substitutions.length > 0 && (
          <div class="l-warning">
            <AlertTriangle size={17} />
            {v.substitutions.join('。')}。
            {v.local && !ws && (
              <button class="link" onClick={() => go('library', sub + '-audit')}>
                查看疑题
              </button>
            )}
          </div>
        )}
        <div class="l-actions">
          {sameSession ? (
            <button class="btn primary" onClick={switchSession}>
              <CirclePlay size={17} />
              继续作答
            </button>
          ) : (
            <>
              <button class="btn primary" onClick={() => launch(v.items, name + ' · ' + v.title)}>
                <CirclePlay size={17} />
                整套练习
              </button>
              <button class="btn outline" onClick={() => launch(v.items, name + ' · ' + v.title, 'exam')}>
                <Clock3 size={16} />
                计时模考
              </button>
            </>
          )}
          {pending.length > 0 && pending.length < v.items.length && (
            <button class="btn soft" onClick={() => launch(pending, name + ' · 未练')}>
              只做未练 {pending.length} 题
            </button>
          )}
          {!!wrong.length && (
            <button class="btn soft" onClick={() => launch(wrong, name + ' · 错题')}>
              重练错题 {wrong.length} 道
            </button>
          )}
          <button
            class="btn outline"
            title="下载可切换试题和解析的 HTML，用浏览器打开后打印。"
            onClick={() => download(name + '-' + v.title + '.html', printable(v), 'text/html;charset=utf-8')}
          >
            <Printer size={16} />
            下载打印卷
          </button>
          <Materials anchor={(ws ? 'wps-' : 'r') + v.n} label={ws ? '原题、素材与答案' : '查看原卷文档'} />
        </div>
      </section>
      <section class="card kit-parts">
        <SectionTitle title="分项练习" />
        {parts.map(([title, qs]) => {
          if (!qs) return null
          const first = qs[0],
            part = stats(qs, course)
          const text =
            first.kind === 'lab'
              ? first.operation
                ? first.file +
                  ' · ' +
                  first.steps.length +
                  ' 步 · ' +
                  (first.operation.authored ? '补写提示' : '本机解析')
                : (first.origin?.focus ?? '模拟卷 01 · 春季阅读活动指南')
              : first.kind === 'case'
                ? v.title + ' · 20 空'
                : qs.length + ' 题 · 已练 ' + part.done + ' 题'
          return (
            <button onClick={() => launch(qs, name + ' · ' + title)}>
              <span>{part.done === part.total ? <CheckCircle2 size={19} /> : <BookMarked size={18} />}</span>
              <span>
                <b>{title}</b>
                <small>{text}</small>
              </span>
              <span class="right">{qs.reduce((n, q) => q.points + n, 0)} 分</span>
              <ChevronRight size={16} />
            </button>
          )
        })}
      </section>
      {ws && (v.local || !library.checks.length) && <Compare no={v.n} />}
    </div>
  )
}
function Books() {
  const { sub } = useApp()
  const mine = personalOf(sub),
    count = mine.filter((q) => !q.personal.review).length
  const collection = (Object.keys(volumes) as Volume[]).filter((v) =>
    mine.some((q) => q.personal.refs.some(([key]) => key === v)),
  )
  return (
    <>
      {collection.length > 0 && (
        <section class="card book-list">
          <SectionTitle title={subjects[sub].short + ' · 本机资料'} />
          <p class="caption">
            去重后可练 {count + (sub === 'wps' ? library.labs.length : 0)} 道。相同题目共用一份进度。
            {sub === 'embedded' ? '预测题单列，不作为历年真题。' : '原卷操作题可分项自评。'}
          </p>
          {collection.map((v) => {
            const rows = fromVolume(v, true)
            const n = rows.reduce((n, q) => n + q.personal.refs.filter(([k]) => k === v).length, 0)
            return (
              <button onClick={() => go('library', sub + '-book-' + v)}>
                <BookOpen size={18} />
                <span>
                  <b>{volumes[v]}</b>
                  <small>
                    {v[0] === 'w'
                      ? '精选单选 · 配套解析'
                      : v[0] === 'p'
                        ? '考前预测 · 选择与填空'
                        : '本机原卷 · 选择、填空、综合'}
                  </small>
                </span>
                <span class="right">
                  {n} 条 · {fromVolume(v).length} 可练
                </span>
                <ChevronRight size={16} />
              </button>
            )
          })}
          {sub === 'wps' && library.labs.length > 0 && (
            <button onClick={() => go('library', 'wps')}>
              <BookCopy size={18} />
              <span>
                <b>上机原题</b>
                <small>题目要求 · 操作提示 · 文件对照</small>
              </span>
              <span class="right">
                {new Set(library.labs.map((q) => q.operation?.n)).size} 套 · {library.labs.length} 个任务
              </span>
              <ChevronRight size={16} />
            </button>
          )}
        </section>
      )}
      <LocalTools />
    </>
  )
}
const normalize = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
function Reader({ v }: { v: Volume }) {
  const { sub, course, launch } = useApp()
  const [term, setTerm] = useState('')
  const [topic, byTopic] = useState('')
  const [kind, byKind] = useState('')
  const [status, byStatus] = useState('')
  const [limit, more] = useState(25)
  const [order, shuffle] = useState(false)
  const base = fromVolume(v)
  const ambiguous = fromVolume(v, true).filter((q) => q.personal.review).length
  const locate = (q: LocalItem) => q.personal.refs.filter(([k]) => k === v)
  const query = normalize(term)
  const numeric = /^\d+$/.test(query)
  const pageQuery = /^p\d+$/.test(query)
  const look = (q: LocalItem) =>
    !query ||
    (numeric || pageQuery
      ? locate(q).some(([, n, page]) =>
          numeric ? n === Number(query) : !!page && page === Number(query.slice(1)),
        )
      : normalize(
          [
            q.stem,
            q.kind === 'choice' ? q.options.join(' ') : q.program || q.code || '',
            topics[q.topic],
          ].join(' '),
        ).includes(query))
  const flagged = ambiguous > 0 ? fromVolume(v, true).filter((q) => q.personal.review && look(q)) : []
  const matches = base.filter(
    (q) =>
      look(q) &&
      (!topic || q.topic === topic) &&
      (!kind || q.kind === kind) &&
      (!status ||
        (status === 'wrong'
          ? isWrong(q, course)
          : status === 'todo'
            ? !course.progress[q.id]
            : course.stars.includes(q.id))),
  )
  const reset = () => {
    setTerm('')
    byTopic('')
    byKind('')
    byStatus('')
    more(25)
  }
  const begin = (max: number) => {
    const next = [...matches]
    if (order)
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[next[i], next[j]] = [next[j], next[i]]
      }
    launch(next.slice(0, max), volumes[v] + ' · ' + (order ? '随机' : '筛选') + '练习')
  }
  return (
    <>
      <button class="back" onClick={() => go('library', sub + '-mine')}>
        <ArrowLeft size={16} />
        返回本机题库
      </button>
      <section class="card book-reader">
        <SectionTitle title={volumes[v]}>
          <Materials anchor={v} />
        </SectionTitle>
        <p class="caption">
          {v[0] === 'p'
            ? '这是考前预测卷。题号沿用册内编号，填空从 401 开始。'
            : v[0] === 'w'
              ? '按全册连续编号。图示题、公式题保留本机插图。'
              : '选择按 1–40、填空按 41–60、综合按 61 检索。'}
          {ambiguous > 0 && (
            <button class="link" onClick={() => go('library', sub + '-audit-' + v)}>
              另有 {ambiguous} 道待复核
            </button>
          )}
        </p>
        <div class="l-filter">
          <label class="l-search">
            <Search size={17} />
            <input
              aria-label="搜索本册"
              placeholder="题号、关键词或页码，如 P23"
              type="search"
              value={term}
              onInput={(e) => {
                setTerm(e.currentTarget.value)
                more(25)
              }}
            />
          </label>
          <select
            aria-label="按专题"
            value={topic}
            onChange={(e) => {
              byTopic(e.currentTarget.value)
              more(25)
            }}
          >
            <option value="">全部专题</option>
            {syllabusTopics[sub]
              .filter((t) => base.some((q) => q.topic === t))
              .map((t) => (
                <option value={t}>{topics[t]}</option>
              ))}
          </select>
          {sub === 'embedded' && (
            <select
              aria-label="按题型"
              value={kind}
              onChange={(e) => {
                byKind(e.currentTarget.value)
                more(25)
              }}
            >
              <option value="">全部题型</option>
              {(['choice', 'fill', 'case'] as const)
                .filter((k) => base.some((q) => q.kind === k))
                .map((k) => (
                  <option value={k}>{kinds[k]}</option>
                ))}
            </select>
          )}
          <select
            aria-label="按学习状态"
            value={status}
            onChange={(e) => {
              byStatus(e.currentTarget.value)
              more(25)
            }}
          >
            <option value="">全部状态</option>
            <option value="todo">未练习</option>
            <option value="wrong">错题</option>
            <option value="star">收藏</option>
          </select>
          <button class="link" onClick={reset}>
            重置
          </button>
        </div>
        <div class="l-actions">
          <button class="btn primary" onClick={() => begin(10)} disabled={!matches.length}>
            练 {Math.min(matches.length, 10)} 题
          </button>
          {matches.length > 10 && (
            <button class="btn outline" onClick={() => begin(matches.length)}>
              练全部 {matches.length} 题
            </button>
          )}
          <label class="l-random">
            <input type="checkbox" checked={order} onChange={(e) => shuffle(e.currentTarget.checked)} />
            随机抽取
          </label>
          <span class="caption right">
            {matches.length} / {base.length} 题
          </span>
        </div>
        {query &&
          flagged.map((q) => (
            <button
              class="result-row"
              onClick={() => go('library', sub + '-audit-' + q.id.replaceAll('-', '_'))}
            >
              <AlertTriangle size={18} />
              <span class="flex1">
                <b>{refLabel(locate(q)[0])}</b>
                <small>待复核 · 点击查看疑点与参考答案</small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        {matches.slice(0, limit).map((q) => (
          <button class="result-row" onClick={() => launch([q], refLabel(locate(q)[0]))}>
            <span class="q-number">
              {locate(q)
                .map(([, n]) => n)
                .join('/')}
            </span>
            <span class="flex1">
              <small>
                {kinds[q.kind]} · {topics[q.topic]} {locate(q)[0][2] ? '· P' + locate(q)[0][2] : ''}{' '}
                {course.progress[q.id] ? (isWrong(q, course) ? '· 需复习' : '· 已掌握') : ''}
              </small>
              <b>
                {q.stem.slice(0, 120)}
                {q.stem.length > 120 ? '…' : ''}
              </b>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {limit < matches.length && (
          <button class="btn soft" onClick={() => more(limit + 25)}>
            继续显示
          </button>
        )}
        {!matches.length && (!query || !flagged.length) && (
          <p class="l-empty">
            没有匹配的题目。
            <button class="link" onClick={reset}>
              清除筛选
            </button>
          </p>
        )}
      </section>
    </>
  )
}
function Audit({ source }: { source: string }) {
  const { sub } = useApp()
  const subset = personalOf(sub).filter(
    (q) =>
      q.personal.review &&
      (!source || q.id === source.replaceAll('_', '-') || q.personal.refs.some(([v]) => v === source)),
  )
  return (
    <section class="card audit-list">
      <h2>疑题复核 · {subset.length} 道</h2>
      {source && (
        <button class="link" onClick={() => go('library', sub + '-audit')}>
          查看本科全部疑题
        </button>
      )}
      <p class="caption">以下记录只供核查，不进入练习、计分和错题统计。</p>
      {subset.map((q) => (
        <article>
          <h3>{q.personal.refs.map(refLabel).join(' ／ ')}</h3>
          <p>{q.stem}</p>
          {q.kind === 'choice' && (
            <ol type="A">
              {q.options.map((x) => (
                <li>{x}</li>
              ))}
            </ol>
          )}
          {q.personal.pics?.map((data, i) => (
            <Figure data={data} alt={'题图 ' + (i + 1)} />
          ))}
          <p class="l-warning">{q.personal.review}</p>
          <BookLinks source={q.personal} />
          {q.explain !== q.personal.review && <p>{q.explain}</p>}
          <details>
            <summary>查看资料答案与校注</summary>
            <pre>{answerText(q)}</pre>
            {q.personal.bookNote && <p>{q.personal.bookNote}</p>}
          </details>
        </article>
      ))}
    </section>
  )
}
