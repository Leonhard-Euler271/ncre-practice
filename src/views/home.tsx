import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Check,
  Target,
  CirclePlay,
  RefreshCcw,
  FileSpreadsheet,
  Cpu,
  CheckCircle2,
  Timer,
  ArrowDownToLine,
  BookText,
} from 'lucide-preact'
import { go, useApp, stats } from '../app-state'
import { courses, papers, quick, getItems } from '../bank'
import { subjects, pad, today, syllabusTopics, topics, range } from '../core/model'
import { pickQuestions, isWrong } from '../core/state'
import { results } from '../core/grading'
import { archiveOf } from '../bank/archive'
import { BookOpenCheck } from 'lucide-preact'
import { labsZip } from '../core/files'
import { guide } from '../bank/guide'
import { TopicIcon, SectionTitle, PageHeading, Meter, Ring, OfficialLinks } from './common'
import { LibraryDoor } from './library'
import { DeskArt } from './art'

function Week() {
  const { course } = useApp()
  const now = new Date(),
    monday = (now.getDay() + 6) % 7
  const dates = range(7).map((i) =>
    today(new Date(now.getFullYear(), now.getMonth(), now.getDate() - monday + i).getTime()),
  )
  return (
    <div class="week">
      {dates.map((date, i) => {
        const count = course.days[date]?.items ?? 0
        return (
          <div
            title={`${date} · 已练 ${count} 题`}
            class={`day ${count ? 'trained' : ''} ${i === monday ? 'is-today' : ''}`}
          >
            <span>{['一', '二', '三', '四', '五', '六', '日'][i]}</span>
            <div>{count ? <Check size={15} /> : i === monday ? '今' : Number(date.slice(-2))}</div>
          </div>
        )
      })}
    </div>
  )
}
function Daily() {
  const { course, sub, data, settings } = useApp()
  const count = course.days[today()]?.items ?? 0
  const numbers = stats(courses[sub], course)
  return (
    <section class="card daily">
      <SectionTitle title="今日进度">
        <button class="more" title="设置每日目标" onClick={() => settings(true)}>
          <Target size={15} />
          调整目标
        </button>
      </SectionTitle>
      <div class="daily-main">
        <Ring value={count} max={data.goal} size={103}>
          <div class="ring-score">
            {count}
            <span> / {data.goal}</span>
          </div>
          <small>{count >= data.goal ? '今日达标' : '今日答题'}</small>
        </Ring>
        <div class="daily-values">
          <div>
            <span>累计学习</span>
            <b>
              {Object.keys(course.days).length}
              <small> 天</small>
            </b>
          </div>
          <div>
            <span>已练题目</span>
            <b>
              {numbers.done}
              <small> 题</small>
            </b>
          </div>
          <div>
            <span>最近正确率</span>
            <b title="各题最近一次作答中，满分题目所占比例">{numbers.rate}</b>
          </div>
        </div>
      </div>
      <Week />
    </section>
  )
}
export function ResumeBanner() {
  const { session, switchSession } = useApp()
  if (!session) return null
  const { complete } = results(getItems(session.ids), session.answers)
  return (
    <button class="resume" onClick={switchSession}>
      <span class="align gap10">
        <CirclePlay size={20} />
        <b>{session.title}</b>
        <span class="secondary">
          已完成 {complete}/{session.ids.length} 题{session.mode === 'exam' ? ' · 计时中' : ''}
        </span>
      </span>
      <span class="link nowrap">
        继续作答 <ArrowRight size={16} />
      </span>
    </button>
  )
}
export function Home() {
  const { course, session, data, sub, launch, switchSession } = useApp()
  const subject = subjects[sub],
    pool = courses[sub],
    ws = sub === 'wps'
  const due = pool.filter((q) => course.progress[q.id]?.due <= Date.now())
  const count = course.days[today()]?.items ?? 0
  const n = Math.min(count >= data.goal ? 10 : data.goal - count, quick(sub).length)
  const done = session ? results(getItems(session.ids), session.answers).complete : 0
  const wrong = pool.filter((q) => isWrong(q, course)).length
  return (
    <div class="home-grid">
      <section class="hero">
        <DeskArt subject={sub} />
        <div class="hero-body">
          <div class="eyebrow">
            <span>NCRE</span>
            <i />
            全国计算机等级考试 <i /> {subject.level} · {subject.code}
          </div>
          <h1>{subject.name}</h1>
          <p>{subject.pattern}</p>
          <div class="hero-action">
            <button
              class="btn primary big"
              onClick={() =>
                session ? switchSession() : launch(pickQuestions(quick(sub), course, n), '每日练习')
              }
            >
              {session
                ? session.mode === 'exam'
                  ? '继续模考'
                  : '继续练习'
                : count >= data.goal
                  ? '再练 10 题'
                  : '开始今日练习'}
              <ArrowRight size={19} />
            </button>
            <span>
              {session
                ? `${session.title} · ${done}/${session.ids.length} 题`
                : `${n} 题 · 约 ${ws ? n : Math.round(1.5 * n)} 分钟`}
            </span>
          </div>
        </div>
      </section>
      <Daily />
      <div class="stack">
        <LibraryDoor />
        <button class="home-lab card archive-home" onClick={() => go('archive')}>
          <span class="topic-symbol common">
            <BookOpenCheck size={22} />
          </span>
          <span class="flex1">
            <strong>历年题解</strong>
            <span class="archive-home-detail">官方样题与历年资料 · {archiveOf(sub).length} 道配套练习</span>
          </span>
          <span class="link right nowrap">
            查题解 <ChevronRight size={16} />
          </span>
        </button>
        <section class="card catalog">
          <SectionTitle title="专项练习" more="全部专项" onClick={() => go('study')} />
          <div>
            {syllabusTopics[sub].map((t) => {
              const s = stats(
                pool.filter((q) => q.topic === t),
                course,
              )
              return (
                <button class="topic-row" onClick={() => go('study', t)}>
                  <TopicIcon topic={t} />
                  <div class="topic-copy">
                    <h3>{topics[t]}</h3>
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
                    练习
                    <ChevronRight size={16} />
                  </span>
                </button>
              )
            })}
          </div>
        </section>
        <button class="home-lab card" onClick={() => go('tools')}>
          <span class="topic-symbol common">{ws ? <FileSpreadsheet /> : <Cpu />}</span>
          <div>
            <h3>{ws ? '公式引用实验' : 'ARM 单步实验'}</h3>
            <p>
              {ws ? '拖动目标单元格，观察 $ 如何锁定行和列。' : '逐条运行指令，查看寄存器与标志位的变化。'}
            </p>
          </div>
          <span class="link right nowrap">
            去试试 <ArrowUpRight size={16} />
          </span>
        </button>
      </div>
      <div class="stack">
        <section class="card review-quick">
          <SectionTitle title="复习空间" more="查看全部" onClick={() => go('review')} />
          <div class="review-numbers">
            <button onClick={() => go('review', 'wrong')}>
              <span class="count-label">
                <i class="dot red" />
                错题
              </span>
              <strong>{wrong}</strong>
            </button>
            <button onClick={() => go('review', 'stars')}>
              <span class="count-label">
                <i class="dot orange" />
                收藏
              </span>
              <strong>{course.stars.length}</strong>
            </button>
            <button onClick={() => go('review', 'notes')}>
              <span class="count-label">
                <i class="dot blue" />
                笔记
              </span>
              <strong>{Object.keys(course.notes).length}</strong>
            </button>
          </div>
          {due.length > 0 && (
            <button class="due-link" onClick={() => go('review', 'due')}>
              <RefreshCcw size={14} />
              今天有 {due.length} 题待复习 <ChevronRight size={15} />
            </button>
          )}
        </section>
        <section class="card paper-preview">
          <SectionTitle title="模拟考场" more="全部 6 套" onClick={() => go('papers')} />
          {papers[sub].slice(0, 3).map((p) => (
            <button class="paper-mini" onClick={() => go('papers', String(p.no))}>
              <span class="mini-number">{pad(p.no)}</span>
              <div>
                <h3>{p.title}</h3>
                <p>
                  {p.items.length} 题<span />
                  120 分钟
                </p>
              </div>
              <ChevronRight class="right quiet" size={17} />
            </button>
          ))}
        </section>
        <div class="local-hint">
          <CheckCircle2 size={15} />
          练习数据仅保存在本机浏览器
        </div>
      </div>
    </div>
  )
}
export function Papers() {
  const { sub, course, route, launch } = useApp()
  const ws = sub === 'wps'
  return (
    <div class="stack">
      <PageHeading title="模拟考场" subtitle="每套 100 分，限时模考 120 分钟。也可以不限时练习，逐题看解析。">
        {ws && (
          <button
            class="btn outline"
            onClick={() =>
              labsZip(
                papers.wps.flatMap((p) => p.items),
                '二级WPS-六套实操素材',
              )
            }
          >
            <ArrowDownToLine size={16} />
            全部实操素材
          </button>
        )}
      </PageHeading>
      <ResumeBanner />
      <LibraryDoor compact />
      <section class="notice horizontal">
        <div>
          <b>{subjects[sub].pattern}</b>
          <p>
            {ws
              ? '单选含公共基础 10 分。操作题需用 WPS 完成，支持文件辅助检查与逐项自评。'
              : '每套含 40 道单选、20 道双空填空和 1 道 20 空综合题。每空独立计分。'}
          </p>
        </div>
        <OfficialLinks sub={sub} />
      </section>
      <div class="papers-grid">
        {papers[sub].map((p) => {
          const title = `模拟卷 ${pad(p.no)} · ${p.title}`
          const last = course.history.find((h) => h.title === title && h.mode === 'exam')
          const score = last ? results(getItems(last.ids), last.answers).got : 0
          return (
            <article
              class={'card paper-card' + (route.arg === String(p.no) ? ' chosen' : '')}
              id={'paper-' + p.no}
            >
              <div class="align gap12">
                <span class="mini-number">{pad(p.no)}</span>
                <div>
                  <p class="caption">原创模拟卷 {pad(p.no)}</p>
                  <h2>{p.title}</h2>
                </div>
                {last ? (
                  <button class="link right" onClick={() => go('report', last.id)}>
                    上次 {score} 分
                  </button>
                ) : (
                  <span class="caption right">未模考</span>
                )}
              </div>
              <div class="paper-facts">
                <span>
                  <Clock3 size={15} />
                  120 分钟
                </span>
                <span>
                  <BookText size={15} />
                  {p.items.length} 题
                </span>
                <span>
                  <Target size={15} />
                  100 分
                </span>
              </div>
              <p class="paper-summary">
                {ws
                  ? p.items
                      .slice(20)
                      .map((q) => (q.kind === 'lab' ? q.file.split('-').at(-1)?.split('.')[0] : ''))
                      .join(' · ') + '三项实操配套真实文件。'
                  : p.items.at(-1)!.stem}
              </p>
              <div class="align gap10">
                <button class="btn primary" onClick={() => launch(p.items, title, 'exam')}>
                  <Timer size={17} />
                  开始模考
                </button>
                <button class="btn outline" onClick={() => launch(p.items, title)}>
                  不限时练习
                </button>
                {ws && (
                  <button
                    class="icon right"
                    aria-label={'下载第' + p.no + '套素材'}
                    title="下载本卷素材"
                    onClick={() => labsZip(p.items, title)}
                  >
                    <ArrowDownToLine size={18} />
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
