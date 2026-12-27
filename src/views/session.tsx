import { useEffect, useState, useRef } from 'preact/hooks'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Send,
  Timer,
  Grid3X3,
  CheckCircle2,
  RotateCcw,
  Maximize2,
  Minimize2,
  History,
  AlertCircle,
} from 'lucide-preact'
import { useApp, go } from '../app-state'
import { getItems, sectionOf } from '../bank'
import { changeAnswer, checkItem, type Attempt, type Session } from '../core/state'
import { results, grade, type Answers, type Response } from '../core/grading'
import { formatTime, letters, pad, subjects, topics, type Question, type Topic } from '../core/model'
import { Meter, Empty, Modal, Ring } from './common'
import { QuestionBody } from './question'

function sections(qs: Question[]) {
  const groups: Record<string, number[]> = {}
  qs.forEach((q, i) => {
    ;(groups[sectionOf(q)] ??= []).push(i)
  })
  return groups
}
function TimerLabel({ session: s }: { session: Session }) {
  const [now, set] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => set(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])
  const time = s.ends ? Math.ceil((s.ends - now) / 1000) : Math.floor((now - s.started) / 1000)
  return (
    <div
      class={'timer nowrap' + (s.ends && time < 600 ? ' urgent' : '')}
      title={s.ends ? '切换页面或关闭后仍会倒计时' : '自开始练习的自然用时，含离开页面时间'}
    >
      <Timer size={17} />
      <span>{s.ends ? '剩余' : '用时'}</span>
      <b>{formatTime(time)}</b>
    </div>
  )
}
type NavProps = {
  qs: Question[]
  answers: Answers
  current: number
  jump: (i: number) => void
  report?: boolean
  limit?: number[]
}
function Navigation({ qs, answers, current, jump, report = false, limit }: NavProps) {
  const gs = sections(qs)
  const { complete, flags, grades } = results(qs, answers)
  return (
    <div class="nav-body">
      <div class="align gap10">
        <h3>答题卡</h3>
        <span class="secondary right">
          {complete} / {qs.length} 题
        </span>
      </div>
      <Meter value={Math.floor((complete / qs.length) * 100)} />
      <div class="key-legend">
        <span>
          <i class={report ? 'nav-ok' : 'nav-done'} />
          {report ? '正确' : '已答'}
        </span>
        <span>
          <i class={report ? 'nav-no' : 'nav-touched'} />
          {report ? '错题' : '部分'}
        </span>
        <span>
          <i />
          未答
        </span>
        <span>
          <Flag size={11} />
          标记 {flags}
        </span>
      </div>
      <div class="nav-sections">
        {Object.entries(gs).map(([name, list]) => (
          <div class="nav-group">
            <h4>{name}</h4>
            <div class="nav-grid">
              {list.map((j) => {
                const g = grades[j],
                  r = answers[qs[j].id]
                const status =
                  report || r?.checked
                    ? g.full
                      ? 'nav-ok'
                      : g.attempted
                        ? 'nav-no'
                        : ''
                    : g.complete
                      ? 'nav-done'
                      : g.attempted
                        ? 'nav-touched'
                        : ''
                return (
                  <button
                    aria-label={`第 ${j + 1} 题${r?.flag ? '，已标记' : ''}`}
                    title={`${name} · 第 ${j + 1} 题`}
                    aria-current={current === j ? 'step' : undefined}
                    class={
                      status +
                      (current === j ? ' nav-current' : '') +
                      (limit && !limit.includes(j) ? ' dim' : '')
                    }
                    onClick={() => jump(j)}
                  >
                    {j + 1}
                    {r?.flag && <Flag class="tiny-flag" size={10} fill="currentColor" />}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Practice() {
  const { session: s } = useApp()
  if (!s)
    return (
      <section class="card">
        <Empty
          title="暂无进行中的练习"
          hint="可以从专题开始，也可以打开历史记录查看已交卷的答案。"
          button="学习记录"
          to="history"
          icon={History}
        />
      </section>
    )
  return <Active key={s.id} s={s} />
}
function Active({ s }: { s: Session }) {
  const { sub, edit, submitNow, storage, confirm } = useApp()
  const [open, showNav] = useState(false)
  const [wide, expand] = useState(false)
  const cursor = s.cursor,
    qs = getItems(s.ids),
    q = qs[cursor],
    r = s.answers[q.id],
    exam = s.mode === 'exam',
    show = !!r?.checked
  const g = grade(q, r)
  function jump(i: number) {
    if (i < 0 || i >= qs.length) return
    edit((c) => (c.current?.id === s.id ? { ...c, current: { ...c.current, cursor: i } } : c))
    showNav(false)
    window.scrollTo(0, 0)
  }
  function update(patch: Partial<Response>) {
    edit((c) => (c.current?.id === s.id ? { ...c, current: changeAnswer(c.current, q.id, patch) } : c))
  }
  const end = cursor === qs.length - 1
  const canCheck = !exam && !show && g.attempted
  const check = () => {
    const lock = () => {
      edit((c) => (c.current?.id === s.id ? checkItem(c, q) : c))
      if (q.kind === 'lab' || q.kind === 'case') window.scrollTo(0, 0)
      else
        requestAnimationFrame(() =>
          document.querySelector('.explanation')?.scrollIntoView({ block: 'nearest' }),
        )
    }
    if (g.complete) {
      lock()
      return
    }
    const count = g.parts.length - (r?.values.filter((v) => v.trim()).length || 0)
    const left = q.kind === 'lab' ? count + ' 项未核对' : count + ' 空未作答'
    confirm({
      title: '检查未完成的题目？',
      body: '还有 ' + left + '。检查后本题将锁定，空白部分得 0 分。取消后可以继续作答。',
      ok: '仍然检查',
      action: lock,
    })
  }
  function forward() {
    if (canCheck) check()
    else if (!end) jump(cursor + 1)
    else submitNow()
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || document.querySelector('dialog[open]'))
        return
      const el = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable) return
      const key = e.key.toUpperCase()
      if (q.kind === 'choice' && !show && /^[A-D1-4]$/.test(key)) {
        e.preventDefault()
        update({ values: [/^\d$/.test(key) ? letters[Number(key) - 1] : key] })
      } else if (key === 'ARROWLEFT' || key === 'ARROWRIGHT') {
        e.preventDefault()
        jump(cursor + (key === 'ARROWLEFT' ? -1 : 1))
      } else if (key === 'ENTER' && el.tagName !== 'BUTTON' && el.tagName !== 'A') {
        e.preventDefault()
        forward()
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  const nav: NavProps = { qs, answers: s.answers, current: cursor, jump }
  return (
    <div class={'session-shell' + (wide ? ' focus-wide' : '')}>
      <div class="session-bar">
        <button
          class="back"
          title={storage === 'ok' ? '保存退出' : '退出练习，存储异常请先备份'}
          onClick={() => go('home')}
        >
          <ArrowLeft size={17} />
          <span>{storage === 'ok' ? '保存退出' : '返回首页'}</span>
        </button>
        <div class="session-title">
          <b>{s.title}</b>
          <span>
            {subjects[sub].short} · {exam ? '限时模考' : '练习模式'}
          </span>
        </div>
        <div class="align right gap12">
          <TimerLabel session={s} />
          <button
            class="icon desktop-icon"
            title="切换宽屏模式"
            aria-label="切换宽屏模式"
            onClick={() => expand(!wide)}
          >
            {wide ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <button class="btn primary small" onClick={submitNow}>
            <Send size={15} />
            交卷
          </button>
        </div>
      </div>
      {Object.keys(sections(qs)).length > 1 && (
        <div class="section-tabs">
          {Object.entries(sections(qs)).map(([name, list]) => (
            <button aria-pressed={list.includes(cursor)} onClick={() => jump(list[0])}>
              {name}{' '}
              <span>
                {list.filter((i) => grade(qs[i], s.answers[qs[i].id]).complete).length}/{list.length}
              </span>
            </button>
          ))}
        </div>
      )}
      <div class="session-layout">
        <section class="card q-card">
          <div class="q-toolbar">
            <div class="align gap8">
              <span>第</span>
              <strong>{pad(cursor + 1)}</strong>
              <span> / {pad(qs.length)} 题</span>
            </div>
            <button
              class={'flag-action right' + (r?.flag ? ' flagged' : '')}
              aria-pressed={r?.flag ?? false}
              onClick={() => update({ flag: !r?.flag })}
            >
              <Flag size={15} fill={r?.flag ? 'currentColor' : 'none'} />
              {r?.flag ? '已标记' : '标记'}
            </button>
            <button class="btn outline small mobile-nav" onClick={() => showNav(true)}>
              <Grid3X3 size={15} />
              答题卡
            </button>
          </div>
          <QuestionBody key={q.id} q={q} r={r} set={update} exam={exam} show={show} />
          <div class="q-action">
            <button class="btn outline" disabled={!cursor} onClick={() => jump(cursor - 1)}>
              <ChevronLeft size={17} />
              上一题
            </button>
            <div class="right align gap8">
              {canCheck && !end && (
                <button class="btn plain" onClick={() => jump(cursor + 1)}>
                  稍后核对
                </button>
              )}
              <button class="btn primary" onClick={forward}>
                {canCheck ? (
                  <>
                    <CheckCircle2 size={17} />
                    检查答案
                  </>
                ) : end ? (
                  <>
                    <Send size={16} />
                    交卷
                  </>
                ) : (
                  <>
                    {g.attempted || exam ? '下一题' : '跳过'}
                    <ChevronRight size={17} />
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
        <aside class="session-aside">
          <section class="card">
            <Navigation {...nav} />
          </section>
          <div class="aside-tips">
            <div class="align gap8">
              {storage === 'ok' ? (
                <>
                  <CheckCircle2 size={14} />
                  已自动保存在本机
                </>
              ) : (
                <>
                  <AlertCircle size={14} />
                  存储异常，请先备份
                </>
              )}
            </div>
            <p>
              {exam
                ? '模考计时不会因离开页面暂停。交卷前可以修改答案。'
                : '检查答案后本题锁定并计入进度。未核对的答案会在交卷时统一判分。'}
            </p>
            {q.kind === 'choice' && <p>按 A–D 或 1–4 选择，← → 切换题目。</p>}
          </div>
        </aside>
      </div>
      {open && (
        <Modal title="题号导航" close={() => showNav(false)}>
          <Navigation {...nav} />
        </Modal>
      )}
    </div>
  )
}

export function Report() {
  const { course, route } = useApp()
  const s = course.history.find((a) => a.id === route.arg)
  return s ? (
    <ReportBody key={s.id} s={s} />
  ) : (
    <section class="card">
      <Empty
        title="未找到这份答卷"
        hint="可能已切换科目或超出最近 60 次记录。请从学习记录中选择答卷。"
        button="学习记录"
        to="history"
      />
    </section>
  )
}
function ReportBody({ s }: { s: Attempt }) {
  const { launch } = useApp()
  const qs = getItems(s.ids)
  const [cursor, pick] = useState(0)
  const [mode, filter] = useState('all')
  const [open, setOpen] = useState(false)
  const { grades, got, total, correct, attempted } = results(qs, s.answers)
  const all = qs.map((_, i) => i),
    missed = all.filter((i) => !grades[i].full),
    skips = all.filter((i) => !grades[i].attempted)
  const flagged = all.filter((i) => s.answers[qs[i].id]?.flag)
  const filters: Record<string, number[]> = { all, wrong: missed, skips, flagged }
  const list = filters[mode]
  const q = qs[cursor],
    pos = list.indexOf(cursor)
  const review = useRef<HTMLDivElement>(null)
  function jump(i: number) {
    if (i < 0 || i >= qs.length) return
    if (!list.includes(i)) filter('all')
    pick(i)
    setOpen(false)
    window.setTimeout(() => review.current?.scrollIntoView({ block: 'start' }), 0)
  }
  const nav = { qs, answers: s.answers, current: cursor, jump, report: true, limit: list }
  const hasLabs = qs.some((q) => q.kind === 'lab')
  const focus = new Map<Topic, { loss: number; indices: number[] }>()
  for (const i of missed) {
    if (!grades[i].attempted) continue
    const t = qs[i].topic
    const v = focus.get(t) ?? { loss: 0, indices: [] as number[] }
    v.loss += grades[i].max - grades[i].points
    v.indices.push(i)
    focus.set(t, v)
  }
  const weakest = Array.from(focus).sort((a, b) => b[1].loss - a[1].loss)[0]
  return (
    <div class="stack">
      <div class="align gap12 wrap">
        <button class="back" onClick={() => go('history')}>
          <History size={16} />
          学习记录
        </button>
        <span class="divider" /> <h2>答题报告</h2>
        <button
          class="btn outline small right"
          onClick={() => (s.fromLibrary ? go('library', s.fromLibrary) : go('home'))}
        >
          {s.fromLibrary ? (s.fromLibrary.includes('-book-') ? '返回题册' : '返回套卷') : '返回首页'}
        </button>
      </div>
      <section class="card scoreboard">
        <Ring size={134} value={got} max={total}>
          <div class="ring-score">
            {got}
            <span> / {total}</span>
          </div>
          <small>练习得分</small>
        </Ring>
        <div class="flex1">
          <h2>{s.title}</h2>
          <p>
            {s.timeout ? '时间到自动交卷' : s.mode === 'exam' ? '限时模考' : '练习模式'} · 用时{' '}
            {formatTime((s.finished - s.started) / 1000)} · 答对 {correct}/{all.length} 题 · 未答{' '}
            {all.length - attempted} 题
          </p>
          <div class="score-tags">
            {Object.entries(sections(qs)).map(([name, a]) => (
              <span>
                {name}{' '}
                <b>
                  {a.reduce((n, j) => n + grades[j].points, 0)} / {a.reduce((n, j) => n + grades[j].max, 0)}
                </b>
              </span>
            ))}
          </div>
          {weakest && (
            <div class="next-lesson">
              <span>
                已答题中，{topics[weakest[0]]}失分最多（{weakest[1].loss} 分）
              </span>
              <button
                class="link"
                onClick={() => {
                  jump(weakest[1].indices[0])
                  filter('wrong')
                }}
              >
                查看第 {weakest[1].indices[0] + 1} 题
              </button>
              <button class="link" onClick={() => go('study', weakest[0])}>
                复习讲义
              </button>
            </div>
          )}
          {hasLabs && <p class="caption">操作分含自评。文件检查用于辅助复核，得分不代表官方考试结果。</p>}
        </div>
        <div class="report-actions">
          {missed.length > 0 && (
            <button
              class="btn primary small"
              onClick={() =>
                launch(
                  missed.map((i) => qs[i]),
                  '未满分题重练',
                )
              }
            >
              重练未满分题 {missed.length}
            </button>
          )}
          <button class="btn outline small" onClick={() => launch(qs, '再练一次')}>
            <RotateCcw size={15} />
            重新练习
          </button>
        </div>
      </section>
      <div class="align gap10 wrap review-filter" ref={review}>
        <div class="segments fit">
          {['全部', '未满分', '未答', '标记'].map((name, i) => {
            const key = Object.keys(filters)[i],
              items = filters[key]
            return (
              <button
                aria-pressed={mode === key}
                disabled={!items.length}
                onClick={() => {
                  filter(key)
                  pick(items[0])
                }}
              >
                {name} {items.length}
              </button>
            )
          })}
        </div>
        <button class="btn outline small right mobile-nav" onClick={() => setOpen(true)}>
          答题卡
        </button>
      </div>
      <div class="session-layout">
        <section class="card q-card">
          <div class="q-toolbar">
            <strong>第 {cursor + 1} 题</strong>
            {s.answers[q.id]?.flag && <Flag class="gold" size={15} fill="currentColor" />}
            <span class="right">
              {pos + 1} / {list.length}
            </span>
          </div>
          <QuestionBody key={q.id} q={q} r={s.answers[q.id]} show />
          <div class="q-action">
            <button class="btn outline" disabled={pos <= 0} onClick={() => jump(list[pos - 1])}>
              <ChevronLeft size={16} />
              上一题
            </button>
            {pos < list.length - 1 ? (
              <button class="btn primary" onClick={() => jump(list[pos + 1])}>
                下一题
                <ChevronRight size={16} />
              </button>
            ) : (
              <button class="btn primary" onClick={() => go('home')}>
                完成复盘
                <Check size={16} />
              </button>
            )}
          </div>
        </section>
        <aside class="session-aside">
          <section class="card">
            <Navigation {...nav} />
          </section>
        </aside>
      </div>
      {open && (
        <Modal title="题号导航" close={() => setOpen(false)}>
          <Navigation {...nav} />
        </Modal>
      )}
    </div>
  )
}
