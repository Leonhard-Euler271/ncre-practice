import { useState } from 'preact/hooks'
import {
  ArrowRight,
  BookMarked,
  ClipboardList,
  CalendarClock,
  ChevronRight,
  ChevronLeft,
  Download,
  NotebookPen,
  Search,
  Star,
  Timer,
  RotateCcw,
  Clock3,
  BarChart3,
  Files,
} from 'lucide-preact'
import { useApp, go, stats, type ReviewTab } from '../app-state'
import { courses, getItems } from '../bank'
import { isWrong, type Course } from '../core/state'
import { results } from '../core/grading'
import { kinds, topics, syllabusTopics, type Question, formatTime, pad, today, range } from '../core/model'
import { refLabel } from '../core/pack'
import { reviewExport } from '../core/files'
import { QuestionBody } from './question'
import { PageHeading, Modal, SectionTitle, Meter, Empty, ToggleStar } from './common'
import { ResumeBanner } from './home'

const tabs = {
  wrong: ['错题本', '最近一次未得满分的题。重练满分后自动移出，历史答卷仍保留。', BookMarked],
  stars: ['收藏', '在题目右上角点星标，收藏值得再看的题目。', Star],
  notes: ['笔记', '在答题或解析页面记录解题思路，按关键词检索。', NotebookPen],
  due: ['待复习', '错题当天复习。连续答对后，下次复习间隔依次为 1、3、7、14、30 天。', CalendarClock],
  all: ['全部题库', '搜索题干、选项、题目材料、题源、考点与笔记。点击条目查看练习与解析。', Files],
} as const
export function Review() {
  const { route, sub } = useApp()
  const tab: ReviewTab = Object.hasOwn(tabs, route.arg) ? (route.arg as ReviewTab) : 'wrong'
  return <List key={sub + '-' + tab} tab={tab} />
}
import { originText, groups } from '../bank/archive/sources'
function searchText(q: Question, c: Course) {
  return [
    q.stem,
    q.label,
    q.personal?.refs.map(refLabel).join(' '),
    q.personal?.context,
    q.origin ? originText(q.origin) : '',
    topics[q.topic],
    c.notes[q.id],
    q.id,
    q.explain,
    ...(q.kind === 'choice'
      ? q.options
      : q.kind === 'lab'
        ? q.steps.flatMap((s) => [s.text, s.hint])
        : [q.code, q.program, ...q.fields.map((f) => f.prompt)]),
  ]
    .join(' ')
    .normalize('NFKC')
    .toLowerCase()
}
function List({ tab }: { tab: ReviewTab }) {
  const { sub, course: c, launch, message } = useApp()
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [kind, setKind] = useState('')
  const [selected, pick] = useState<Question | null>(null)
  const [page, setPage] = useState(0)
  const [exporting, setExport] = useState(false)
  const now = Date.now(),
    pool = courses[sub]
  const sets: Record<ReviewTab, Question[]> = {
    wrong: pool.filter((q) => isWrong(q, c)),
    stars: pool
      .filter((q) => c.stars.includes(q.id))
      .sort((a, b) => c.stars.indexOf(a.id) - c.stars.indexOf(b.id)),
    notes: pool.filter((q) => c.notes[q.id]?.trim()),
    due: pool.filter((q) => c.progress[q.id]?.due <= now),
    all: pool,
  }
  if (tab === 'wrong' || tab === 'notes')
    sets[tab].sort((a, b) => (c.progress[b.id]?.at ?? 0) - (c.progress[a.id]?.at ?? 0))
  if (tab === 'due') sets.due.sort((a, b) => c.progress[a.id].due - c.progress[b.id].due)
  const needle = query.trim().normalize('NFKC').toLowerCase()
  const shown = sets[tab].filter(
    (q) =>
      (!needle || searchText(q, c).includes(needle)) &&
      (!topic || topic === q.topic) &&
      (!kind || q.kind === kind),
  )
  const size = 12,
    last = Math.max(0, Math.ceil(shown.length / size) - 1),
    n = Math.min(last, page)
  const [label, hint, Icon] = tabs[tab]
  const latest =
    selected &&
    [c.current, ...c.history].find(
      (h) => h?.answers[selected.id] && (h !== c.current || h.answers[selected.id].checked),
    )
  const limited = c.current?.mode === 'exam'
  function start(qs: Question[]) {
    pick(null)
    launch(qs, tab === 'wrong' ? '错题重练' : label + '练习')
  }
  function reset() {
    setPage(0)
    setQuery('')
    setTopic('')
    setKind('')
  }
  function exportAll(format: 'csv' | 'md') {
    reviewExport(sub, shown, c, format, label)
    setExport(false)
    message('已导出 ' + shown.length + ' 道题')
  }
  return (
    <div class="stack">
      <PageHeading title="复习空间" subtitle="把错题、笔记和收藏放在一起，按自己的节奏重新练习。">
        <button class="btn outline" disabled={!shown.length || limited} onClick={() => setExport(true)}>
          <Download size={16} />
          导出
        </button>
        <button
          class="btn primary"
          disabled={!shown.length || limited}
          onClick={() => start(shown.slice(0, 20))}
        >
          {shown.length > 20 ? '练习前 20 题' : '重练 ' + shown.length + ' 题'}
          <ArrowRight size={16} />
        </button>
      </PageHeading>
      <ResumeBanner />
      {limited ? (
        <section class="card">
          <Empty
            title="本场模考正在进行"
            hint="交卷后可以查看本学科的题库解析、笔记和错题。"
            to="practice"
            button="回到考场"
            icon={Timer}
          />
        </section>
      ) : (
        <section class="card library">
          <div class="library-tabs">
            {(Object.keys(tabs) as ReviewTab[]).map((t) => {
              const [name, , I] = tabs[t]
              return (
                <button aria-pressed={t === tab} onClick={() => go('review', t)}>
                  <I size={16} />
                  {name}
                  <span>{sets[t].length}</span>
                </button>
              )
            })}
          </div>
          <p class="secondary">{hint}</p>
          <div class="filters">
            <label class="search">
              <Search size={17} />
              <input
                type="search"
                placeholder="搜索题干、知识点或笔记"
                aria-label="搜索题目"
                value={query}
                onInput={(e) => {
                  setPage(0)
                  setQuery(e.currentTarget.value)
                }}
              />
            </label>
            <select
              aria-label="按专题筛选"
              value={topic}
              onChange={(e) => {
                setPage(0)
                setTopic(e.currentTarget.value)
              }}
            >
              <option value="">全部专题</option>
              {syllabusTopics[sub].map((t) => (
                <option value={t}>{topics[t]}</option>
              ))}
            </select>
            <select
              aria-label="按题型筛选"
              value={kind}
              onChange={(e) => {
                setPage(0)
                setKind(e.currentTarget.value)
              }}
            >
              <option value="">全部题型</option>
              {[...new Set(pool.map((q) => q.kind))].map((k) => (
                <option value={k}>{kinds[k]}</option>
              ))}
            </select>
          </div>
          {!shown.length ? (
            sets[tab].length ? (
              <Empty
                title="没有匹配的题目"
                hint="可更换关键词、专题或题型。"
                icon={Search}
                button="重置筛选"
                click={reset}
              />
            ) : (
              <Empty
                title={
                  tab === 'due'
                    ? '今天还没有待复习的题'
                    : tab === 'wrong'
                      ? '当前没有错题'
                      : tab === 'stars'
                        ? '还没有收藏题目'
                        : '还没有学习笔记'
                }
                hint={hint}
                icon={Icon}
              />
            )
          ) : (
            <>
              <div class="review-list">
                {shown.slice(n * size, (n + 1) * size).map((q) => {
                  const p = c.progress[q.id],
                    note = c.notes[q.id]
                  return (
                    <article class="list-row" key={q.id}>
                      <button class="row-summary flex1" onClick={() => pick(q)}>
                        <div class="row-tags">
                          <span class="badge">{kinds[q.kind]}</span>
                          <span>{topics[q.topic]}</span>
                          <span>
                            {q.origin
                              ? groups[q.origin.group].year + ' · 变式'
                              : (q.label ?? '卷 ' + pad(q.paper))}
                          </span>
                          {p && (
                            <span class={p.last === q.points ? 'good' : 'bad'}>
                              最近 {p.last}/{q.points} 分
                            </span>
                          )}
                          {p && tab === 'due' && <span>到期 {today(p.due)}</span>}
                        </div>
                        <h3>{q.stem}</h3>
                        {note && (
                          <div class="inline-note">
                            <NotebookPen size={14} />
                            <span>{note}</span>
                          </div>
                        )}
                      </button>
                      <ToggleStar id={q.id} />
                      <button class="icon" aria-label="查看详情" onClick={() => pick(q)}>
                        <ChevronRight size={18} />
                      </button>
                    </article>
                  )
                })}
              </div>
              <div class="pager">
                <span>共 {shown.length} 道题</span>
                <button
                  class="icon"
                  disabled={n === 0}
                  aria-label="上一页"
                  onClick={() => {
                    setPage(n - 1)
                    window.scrollTo(0, 0)
                  }}
                >
                  <ChevronLeft size={17} />
                </button>
                <b>
                  {n + 1} / {last + 1}
                </b>
                <button
                  class="icon"
                  disabled={n >= last}
                  aria-label="下一页"
                  onClick={() => {
                    setPage(n + 1)
                    window.scrollTo(0, 0)
                  }}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {selected && (
        <Modal
          large
          title={(selected.label ?? '卷 ' + pad(selected.paper)) + ' · ' + topics[selected.topic]}
          close={() => pick(null)}
        >
          <QuestionBody key={selected.id} q={selected} r={latest?.answers[selected.id]} show inModal />
          <div class="modal-actions">
            <button
              class="btn outline"
              onClick={() => {
                pick(null)
                go('study', selected.topic)
              }}
            >
              考点讲义
            </button>
            <button class="btn primary" onClick={() => start([selected])}>
              重练此题
              <RotateCcw size={15} />
            </button>
          </div>
        </Modal>
      )}
      {exporting && (
        <Modal
          title={'导出' + label}
          close={() => setExport(false)}
          description={`将当前筛选的 ${shown.length} 道题连同答案、解析和个人笔记保存到本机。备份整个学习进度请使用设置中的 JSON 备份。`}
        >
          <div class="modal-actions">
            <button class="btn outline" onClick={() => exportAll('csv')}>
              导出 CSV
            </button>
            <button class="btn primary" onClick={() => exportAll('md')}>
              导出 Markdown
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
export function LearningHistory() {
  const { sub, course: c } = useApp()
  const pool = courses[sub],
    s = stats(pool, c)
  const [filter, setFilter] = useState('all')
  const days = range(14).map((i) => {
    const d = new Date()
    d.setDate(d.getDate() - (13 - i))
    return today(d.getTime())
  })
  const max = Math.max(...days.map((d) => c.days[d]?.items ?? 0), 1)
  const total = Object.values(c.days).reduce((sum, v) => sum + v.items, 0)
  const records = c.history.filter((r) => filter === 'all' || r.mode === filter)
  return (
    <div class="stack">
      <PageHeading title="学习记录" subtitle="各专题按每道题最后一次判分统计。部分得分不计为整题答对。" />
      <ResumeBanner />
      <div class="history-top">
        <section class="card activity">
          <SectionTitle title="最近 14 天" icon={BarChart3} />
          <div class="history-totals">
            {[
              ['累计作答', total],
              ['学习天数', Object.keys(c.days).length],
              ['已练题目', s.done + '/' + s.total],
              ['最近正确率', s.rate],
            ].map(([a, b]) => (
              <div>
                <p>{a}</p>
                <strong>{b}</strong>
              </div>
            ))}
          </div>
          <div class="day-chart">
            {days.map((day) => {
              const d = c.days[day],
                items = d?.items ?? 0
              return (
                <div title={day + ' · ' + items + ' 题 · 满分 ' + (d?.full ?? 0) + ' 题'}>
                  <div class="bar-container">
                    <i
                      style={{ height: items ? (items / max) * 100 + '%' : '2px' }}
                      class={items ? 'solid' : ''}
                    />
                    {items > 0 && <span style={{ bottom: (items / max) * 100 + '%' }}>{items}</span>}
                  </div>
                  <small>{Number(day.slice(-2))}</small>
                </div>
              )
            })}
          </div>
          <div class="chart-caption">
            <span>{days[0]}</span>
            <span>每日作答数</span>
            <span>{days.at(-1)}</span>
          </div>
        </section>
        <section class="card mastery">
          <SectionTitle title="专题正确率" />
          {syllabusTopics[sub].map((topic) => {
            const t = stats(
              pool.filter((q) => q.topic === topic),
              c,
            )
            return (
              <button onClick={() => go('study', topic)}>
                <span>{topics[topic]}</span>
                <Meter value={t.done ? Math.round((t.right / t.done) * 100) : 0} />
                <b>{t.rate}</b>
              </button>
            )
          })}
        </section>
      </div>
      <section class="card history-list">
        <SectionTitle title="交卷记录">
          <div class="segments fit">
            {['all', 'practice', 'exam'].map((f, i) => (
              <button aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {['全部', '练习', '模考'][i]}
              </button>
            ))}
          </div>
        </SectionTitle>
        {records.length ? (
          records.map((r) => {
            const res = results(getItems(r.ids), r.answers)
            const d = new Date(r.finished)
            return (
              <button class="history-row" onClick={() => go('report', r.id)}>
                <span class={'badge ' + (r.mode === 'exam' ? 'pale' : '')}>
                  {r.mode === 'exam' ? '模考' : '练习'}
                </span>
                <div class="flex1">
                  <h3>{r.title}</h3>
                  <p>
                    {today(r.finished)} {pad(d.getHours())}:{pad(d.getMinutes())} · {res.correct}/
                    {r.ids.length} 题答对{r.timeout ? ' · 自动交卷' : ''}
                  </p>
                </div>
                <span class="align quiet gap8 elapsed">
                  <Clock3 size={15} />
                  {formatTime((r.finished - r.started) / 1000)}
                </span>
                <span class="record-score">
                  <b>{res.got}</b> / {res.total} 分
                </span>
                <ChevronRight size={17} class="quiet" />
              </button>
            )
          })
        ) : (
          <Empty
            title="还没有交卷记录"
            hint="完成一组练习或一场模拟考试后，可在这里回看每道题的作答和解析。"
            to={filter === 'exam' ? 'papers' : 'study'}
            icon={ClipboardList}
          />
        )}
        {records.length > 0 && <p class="caption">每科保留最近 60 次交卷详情，累计练习进度单独保存。</p>}
      </section>
    </div>
  )
}
