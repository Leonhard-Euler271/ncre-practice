import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  FileDown,
  SlidersHorizontal,
  Search,
  Check,
} from 'lucide-preact'
import { useState } from 'preact/hooks'
import { go, useApp, stats } from '../app-state'
import { courses, papers, quick } from '../bank'
import { topics, syllabusTopics, pad, kinds, type Kind, type Question, type Topic } from '../core/model'
import { pickQuestions } from '../core/state'
import { guide } from '../bank/guide'
import { PageHeading, TopicIcon, SectionTitle, Meter } from './common'
import { ResumeBanner } from './home'
import { groups } from '../bank/archive/sources'
import { downloadLab } from '../core/files'

export function Study() {
  const { sub, route, course } = useApp()
  const chosen = syllabusTopics[sub].find((t) => route.arg === t)
  if (chosen) return <Lesson key={chosen} topic={chosen} />
  const pool = courses[sub]
  const practice = pool.filter((q) => q.kind === 'lab' || q.kind === 'case')
  return (
    <div class="stack">
      <PageHeading title="专项练习" subtitle="按考纲学习知识点，逐题练习。选择一个专题可阅读讲义并定制练习。">
        <button class="btn outline" onClick={() => go('review', 'all')}>
          <Search size={16} />
          搜索题库
        </button>
      </PageHeading>
      <ResumeBanner />
      <div class="study-columns">
        <div class="stack">
          <div class="card catalog">
            <SectionTitle title="考纲专题">
              <span class="caption">共 {pool.length} 题</span>
            </SectionTitle>
            {syllabusTopics[sub].map((t) => {
              const s = stats(
                pool.filter((q) => q.topic === t),
                course,
              )
              const read = guide[t].units.filter((_, i) => course.read.includes(t + '-' + i)).length
              return (
                <button class="topic-row" onClick={() => go('study', t)}>
                  <TopicIcon topic={t} />
                  <div class="topic-copy">
                    <h3>
                      {topics[t]}{' '}
                      <span class="caption">
                        讲义 {read}/{guide[t].units.length}
                      </span>
                    </h3>
                    <p>{guide[t].summary}</p>
                  </div>
                  <div class="topic-progress">
                    <div class="align">
                      <span>已练</span>
                      <span>
                        <b>{s.done}</b> / {s.total}
                      </span>
                    </div>
                    <Meter value={s.pct} />
                  </div>
                  <span class="topic-go">
                    进入
                    <ChevronRight size={16} />
                  </span>
                </button>
              )
            })}
          </div>
          <TaskList items={practice} />
        </div>
        <PracticeBuilder key={sub} pool={quick(sub)} />
      </div>
    </div>
  )
}
function TaskList({ items }: { items: Question[] }) {
  const { sub, launch, course } = useApp()
  const ws = sub === 'wps'
  const valid = [...new Set(items.map((q) => q.topic))]
  const [filter, setFilter] = useState<string>(valid[0])
  const shown = items.filter((q) => !ws || q.topic === filter)
  return (
    <section class="card tasks">
      <SectionTitle title={ws ? '上机操作题' : '综合题训练'}>
        <span class="caption">{ws ? '含练习素材与操作提示' : '每题 20 空'}</span>
      </SectionTitle>
      {ws && valid.length > 1 && (
        <div class="segments fit">
          {valid.map((t) => (
            <button aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {topics[t]}
            </button>
          ))}
        </div>
      )}
      {shown.map((q) => {
        const title = q.origin?.focus ?? q.label ?? papers[sub][q.paper - 1].title
        return (
          <div class="task-row">
            <span class="mini-number">
              {q.origin
                ? '题解'
                : q.personal || (q.kind === 'lab' && q.operation)
                  ? '本机'
                  : q.label
                    ? '套练'
                    : pad(q.paper)}
            </span>
            <div class="flex1">
              <h3>{title}</h3>
              <p>
                {q.origin && groups[q.origin.group].date + ' · '}
                {q.points} 分 · {q.kind === 'lab' ? q.steps.length + ' 个检查项' : '20 个填空'}{' '}
                {course.progress[q.id] && ' · 最近 ' + course.progress[q.id].last + ' 分'}
              </p>
            </div>
            {q.kind === 'lab' && !q.operation && (
              <button
                class="icon"
                title="下载素材"
                aria-label={'下载' + title + '素材'}
                onClick={() => downloadLab(q, false)}
              >
                <FileDown size={17} />
              </button>
            )}
            <button
              class="btn soft small"
              onClick={() => launch([q], title + ' · ' + (ws ? topics[q.topic] : '综合题'))}
            >
              开始练习
            </button>
          </div>
        )
      })}
    </section>
  )
}
function PracticeBuilder({ pool, topic }: { pool: Question[]; topic?: Topic }) {
  const { course, launch } = useApp()
  const [kind, changeKind] = useState<Kind | 'all'>('all')
  const [mode, setMode] = useState('smart')
  const [n, setN] = useState(10)
  const types = [...new Set(pool.map((q) => q.kind))]
  const candidates = pool.filter(
    (q) => (kind === 'all' || q.kind === kind) && (mode !== 'new' || !course.progress[q.id]),
  )
  const take = n ? Math.min(n, candidates.length) : candidates.length
  const title = topic ? topics[topic] : '综合专项'
  function run() {
    const qs =
      mode === 'smart'
        ? pickQuestions(candidates, course, take)
        : mode === 'random'
          ? pickQuestions(candidates, { ...course, progress: {} }, take)
          : candidates.slice(0, take)
    launch(qs, title + ' · ' + take + ' 题')
  }
  return (
    <section class="card builder">
      <SectionTitle title="定制练习" icon={SlidersHorizontal} />
      <label>练习范围</label>
      <p class="scope-name">
        {topic ? topics[topic] : '全部专题'} · {types.map((t) => kinds[t]).join('、')}
      </p>
      {types.length > 1 && (
        <div class="segments">
          {(['all', ...types] as const).map((t) => (
            <button aria-pressed={kind === t} onClick={() => changeKind(t)}>
              {t === 'all' ? '全部' : kinds[t]}
            </button>
          ))}
        </div>
      )}
      <label for="order">出题方式</label>
      <select id="order" value={mode} onChange={(e) => setMode(e.currentTarget.value)}>
        <option value="smart">错题与到期复习优先</option>
        <option value="new">只练未做题</option>
        <option value="random">随机抽题</option>
        <option value="order">按题库顺序</option>
      </select>
      <label>
        题量 <span class="caption">可选 {candidates.length} 题</span>
      </label>
      <div class="segments">
        {[5, 10, 20, 0].map((total) => (
          <button aria-pressed={n === total} onClick={() => setN(total)}>
            {total || '全部'}
          </button>
        ))}
      </div>
      <button class="btn primary full" disabled={!take} onClick={run}>
        {take ? '开始练习 · ' + take + ' 题' : '没有符合条件的题目'}
        <ArrowRight size={16} />
      </button>
      <p class="caption">
        可随时查看解析。
        {mode === 'smart' ? '先练未得满分和已到期的题，再从未做题中补足。' : '答题数量按可选范围自动调整。'}
      </p>
    </section>
  )
}
function Lesson({ topic }: { topic: Topic }) {
  const { sub, course, edit } = useApp()
  const { units, summary } = guide[topic]
  const items = courses[sub].filter((q) => q.topic === topic && (q.kind === 'case' || q.kind === 'lab'))
  return (
    <div class="stack">
      <button class="back" onClick={() => go('study')}>
        <ArrowLeft size={16} />
        全部专项
      </button>
      <PageHeading title={topics[topic]} subtitle={summary}>
        <button class="btn outline" onClick={() => go('tools')}>
          <FlaskConical size={16} />
          互动实验
        </button>
      </PageHeading>
      <div class="study-columns">
        <div class="stack">
          <section class="card guide">
            <SectionTitle title="考点讲义" icon={BookOpen}>
              <span class="caption">{units.length} 个考点</span>
            </SectionTitle>
            {units.map(([title, body, example], i) => {
              const id = topic + '-' + i,
                read = course.read.includes(id)
              return (
                <article>
                  <div class="align gap10">
                    <span class="unit-number">{pad(i + 1)}</span>
                    <h3>{title}</h3>
                    <button
                      class={'link right nowrap' + (read ? ' good' : '')}
                      aria-pressed={read}
                      onClick={() =>
                        edit((c) => ({ ...c, read: read ? c.read.filter((s) => s !== id) : [...c.read, id] }))
                      }
                    >
                      {read ? <CheckCircle2 size={15} /> : <Check size={15} />}
                      {read ? '已学' : '标为已学'}
                    </button>
                  </div>
                  <p>{body}</p>
                  <div class="example">{example}</div>
                </article>
              )
            })}
          </section>
          {items.length > 0 && <TaskList key={topic} items={items} />}
        </div>
        <PracticeBuilder topic={topic} pool={quick(sub, topic)} />
      </div>
    </div>
  )
}
