import { useState, useRef } from 'preact/hooks'
import {
  Check,
  Lightbulb,
  X,
  ArrowDownToLine,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  NotebookPen,
  ChevronDown,
  ChevronUp,
  BookOpen,
} from 'lucide-preact'
import { letters, kinds, topics, type Question, type Lab, type Written, pad, type Field } from '../core/model'
import { type Response, grade } from '../core/grading'
import { inspect, maxFileBytes } from '../core/inspect'
import { groups, sourceLabel } from '../bank/archive/sources'
import { SourceRecap } from './source'
import { downloadLab, material } from '../core/files'
import { useApp } from '../app-state'
import { Modal, Note, ToggleStar } from './common'
import { guide } from '../bank/guide'
import { extensions, sheetResults } from '../bank/extension'
import { library } from '../bank/personal'
import { Figure, BookLinks } from './figures'
import { Compare } from './compare'
import { refLabel } from '../core/pack'
import { projects } from '../bank/labs'

type Props = {
  q: Question
  r?: Response
  show: boolean
  set?: (patch: Partial<Response>) => void
  exam?: boolean
  inModal?: boolean
}
const kindHint = (field: Field) =>
  field.mode === 'exact'
    ? '区分大小写'
    : field.mode === 'number'
      ? '填数值'
      : field.mode === 'hex'
        ? '十六进制'
        : '填写答案'

export function QuestionBody({ q, r, show, set, exam = false, inModal = false }: Props) {
  const g = grade(q, r)
  const selected = r?.values ?? []
  const { course } = useApp()
  const [notes, setNotes] = useState(false)
  const [showCase, setShowCase] = useState(false)
  const preview = inModal && !g.attempted
  const illustrations = q.personal?.pics
  const imageChoices =
    q.kind === 'choice' &&
    illustrations?.length === 4 &&
    q.options.every((v, i) => v === '见图 ' + letters[i])
  const [tips, showTips] = useState(false)
  function answer(i: number, value: string) {
    if (!set || show) return
    const values = Array.from({ length: Math.max(i + 1, selected.length) }, (_, j) =>
      j === i ? value : (selected[j] ?? ''),
    )
    set({ values })
  }
  return (
    <div class="question-body">
      <div class="q-meta">
        <span class="badge pale">{kinds[q.kind]}</span>
        <span>{topics[q.topic]}</span>
        <i />
        <span>{q.points} 分</span>
        <div class="align right gap8">
          <ToggleStar id={q.id} />
          {(!exam || show) && (
            <button
              class={'icon labelled ' + (notes || course.notes[q.id] ? 'blue-text' : '')}
              aria-label="切换笔记"
              aria-expanded={notes}
              onClick={() => setNotes(!notes)}
            >
              <NotebookPen size={18} />
              <span>笔记</span>
            </button>
          )}
        </div>
      </div>
      {notes && <Note id={q.id} auto />}
      {q.origin && (
        <div class="origin-tag">
          {groups[q.origin.group].date} · {sourceLabel(q.origin)} · 配套变式
        </div>
      )}
      {q.personal && <div class="origin-tag">本机资料 · {q.personal.refs.map(refLabel).join(' ／ ')}</div>}
      {!q.personal && q.label && (
        <div class="origin-tag">
          {q.label}
          {q.kind === 'lab' && q.operation ? ' · 本机上机题' : ' · 配套练习'}
        </div>
      )}
      <h2 class="q-stem">{q.stem}</h2>
      {q.personal?.context && (
        <div class="supplement">
          <b>补充条件</b> {q.personal.context}
        </div>
      )}
      {!imageChoices &&
        illustrations?.map((data, index) => <Figure data={data} alt={'题图 ' + (index + 1)} />)}
      {q.kind === 'choice' ? (
        <div class="options" role="group" aria-label="备选答案">
          {q.options.map((opt, i) => {
            const letter = letters[i],
              active = selected[0] === letter
            return (
              <button
                class={`option ${active ? 'selected' : ''} ${show && i === q.answer ? 'correct' : show && active ? 'incorrect' : ''}`}
                onClick={() => answer(0, letter)}
                disabled={show}
                aria-pressed={active}
              >
                <span class="letter">{letter}</span>
                <span class="option-text">
                  {imageChoices ? (
                    <img
                      class="formula-picture"
                      src={'data:image/webp;base64,' + illustrations![i]}
                      alt={opt + ' 关系代数表达式'}
                    />
                  ) : (
                    opt
                  )}
                </span>
                {show ? (
                  i === q.answer ? (
                    <CheckCircle2 class="right" size={19} />
                  ) : active ? (
                    <X class="right" size={19} />
                  ) : null
                ) : active ? (
                  <Check class="right" size={18} />
                ) : null}
              </button>
            )
          })}
        </div>
      ) : q.kind === 'lab' ? (
        <LabBody q={q} r={r} show={show} exam={exam} set={set} answer={answer} />
      ) : (
        <div class={q.kind === 'case' ? 'case-layout' : 'written'}>
          {q.code && <CaseReference q={q} answers={selected} show={show} />}
          <div class="fields">
            <div class="field-tip">
              {q.fields.length} 空 · 每空 1 分，按题设单位作答{q.kind === 'case' ? '。可逐空保存。' : ''}
            </div>
            {q.kind === 'case' && q.code && !inModal && (
              <>
                <button class="link show-case" onClick={() => setShowCase(true)}>
                  <BookOpen size={15} />
                  查看题设
                </button>
                {showCase && (
                  <Modal title="查看题设" close={() => setShowCase(false)}>
                    <CaseReference q={q} answers={selected} show={show} close={() => setShowCase(false)} />
                  </Modal>
                )}
              </>
            )}
            {q.fields.map((f, i) => (
              <div
                id={q.id + '-row-' + i}
                class={'field-row' + (show && !preview ? (g.parts[i] ? ' hit' : ' miss') : '')}
              >
                <label for={q.id + '-' + i}>
                  <span>{pad(i + 1)}</span>
                  {f.prompt}
                </label>
                {!preview && (
                  <div class="input-line">
                    <input
                      type="text"
                      id={q.id + '-' + i}
                      value={selected[i] ?? ''}
                      readOnly={show}
                      maxLength={160}
                      spellcheck={false}
                      autoComplete="off"
                      autoCapitalize="off"
                      placeholder={show ? '未作答' : kindHint(f)}
                      onInput={(e) => answer(i, e.currentTarget.value)}
                    />
                    {show &&
                      (g.parts[i] ? <CheckCircle2 class="good" size={18} /> : <X class="bad" size={18} />)}
                  </div>
                )}
                {show && (
                  <p class="solution">
                    <b>参考</b> {f.answers.join(' / ')}
                    {q.kind === 'case' && <span>{f.why}</span>}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {show && (
        <div class={'explanation ' + (g.full ? 'ok' : '')}>
          <div class="align gap8">
            {g.full ? <CheckCircle2 size={17} /> : <Lightbulb size={18} />}
            <b>
              {preview
                ? '参考解析'
                : g.full
                  ? '回答正确'
                  : g.attempted
                    ? g.points
                      ? '部分得分'
                      : '需要复习'
                    : '未作答'}
            </b>
            {!preview && (
              <strong class="right">
                {g.points} / {g.max} 分
              </strong>
            )}
          </div>
          {q.kind === 'choice' && (
            <div class="answer-line">
              {!preview && (
                <span>
                  我的答案 <b>{selected[0] || '未选'}</b>
                </span>
              )}
              <span>
                {q.personal ? '参考答案' : '正确答案'} <b>{letters[q.answer]}</b>
              </span>
            </div>
          )}
          <p>{q.explain}</p>
          {!inModal && (
            <button class="link" onClick={() => showTips(!tips)}>
              <BookOpen size={15} />
              回看专题讲义{tips ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          {tips && <MiniLesson q={q} />}
        </div>
      )}
      {show && q.personal && <BookLinks source={q.personal} />}
      {show && q.personal?.bookNote && (
        <details class="origin-recap book-notes">
          <summary>{q.subject === 'wps' ? '对照题册原解析' : '查看原答案与校注'}</summary>
          <p>{q.personal.bookNote}</p>
          <small>原资料保留供对照，可能存在版本差异或笔误。</small>
        </details>
      )}
      {show && q.origin && (
        <details class="origin-recap">
          <summary>回看来源与对照解析</summary>
          <SourceRecap q={q} origin={q.origin} />
        </details>
      )}
      {show && q.kind === 'lab' && !q.origin && !q.operation && <MorePractice q={q} />}
      {show && inModal && !notes && <Note id={q.id} />}
    </div>
  )
}
function CaseReference({
  q,
  answers,
  show,
  close,
}: {
  q: Written
  answers: string[]
  show: boolean
  close?: () => void
}) {
  function jump(n: number) {
    close?.()
    requestAnimationFrame(() => {
      document.getElementById(q.id + '-row-' + n)?.scrollIntoView({ block: 'center' })
      document.getElementById(q.id + '-' + n)?.focus({ preventScroll: true })
    })
  }
  return (
    <div class="case-card">
      <h3>
        <BookOpen size={16} />
        题设与参数
      </h3>
      {q.personal ? (
        <details class="register-note">
          <summary>查看附录与寄存器说明</summary>
          <pre class="case-data">{q.code}</pre>
        </details>
      ) : (
        <pre class="case-data">{q.code}</pre>
      )}
      {q.program && (
        <>
          <h3 class="program-head">
            {q.personal
              ? show
                ? '题干与参考答案'
                : '综合题原文'
              : show
                ? 'C 语言参考片段'
                : '补全 C 语言片段'}
          </h3>
          <div class="caption">
            点击编号定位答题空。
            {q.personal ? '题目中的图示与部分表格以文字条件补充。' : '片段省略了部分定义和初始化。'}
          </div>
          <pre class="case-program">
            {q.program.split(/(\{\{\d+\}\})/g).map((token, i) => {
              if (i % 2 === 0) return token
              const n = Number(token.slice(2, -2)) - 1
              const value = show ? q.fields[n].answers[0] : answers[n]?.trim()
              return (
                <button
                  type="button"
                  class="code-blank"
                  aria-label={pad(n + 1) + (value || '＿') + '，定位第 ' + (n + 1) + ' 空'}
                  title={q.fields[n].prompt}
                  onClick={() => jump(n)}
                >
                  <small>{pad(n + 1)}</small>
                  {value || '＿'}
                </button>
              )
            })}
          </pre>
        </>
      )}
    </div>
  )
}

function MiniLesson({ q }: { q: Question }) {
  return (
    <div class="mini-lesson">
      {guide[q.topic].units.map(([title, body, ex]) => (
        <details>
          <summary>{title}</summary>
          <p>{body}</p>
          <p>{ex}</p>
        </details>
      ))}
    </div>
  )
}
function MorePractice({ q }: { q: Lab }) {
  const i = q.paper - 1
  const [title, task, solution] = extensions[q.topic][i]
  return (
    <div class="more-practice">
      {q.topic === 'sheet' && (
        <div class="lab-results">
          {projects[i].metrics.map((metric, j) => (
            <div>
              <span>
                J{j + 2} · {metric}
              </span>
              <b>{sheetResults[i][j]}</b>
            </div>
          ))}
        </div>
      )}
      {q.topic === 'sheet' && (
        <p class="caption">以上是按原始数据计算的核对值。显示的小数位受单元格格式影响。</p>
      )}
      <details class="challenge">
        <summary>举一反三 · {title}</summary>
        <p class="caption">不计分。请在参考文件的副本上尝试。</p>
        <p>{task}</p>
        <details>
          <summary>参考步骤与结果</summary>
          <p>{solution}</p>
        </details>
      </details>
    </div>
  )
}
function LabBody({
  q,
  r,
  show,
  exam,
  set,
  answer,
}: {
  q: Lab
  r?: Response
  show: boolean
  exam: boolean
  set?: Props['set']
  answer: (idx: number, v: string) => void
}) {
  const selected = r?.values || []
  const picker = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [loading, busy] = useState(false)
  const [help, setHelp] = useState<number[]>([])
  const [again, setAgain] = useState<Record<string, boolean> | undefined>()
  const checks = again ?? r?.fileChecks
  const auto = q.steps.filter((s) => s.rule).length
  const { course } = useApp()
  const sid = course.current?.id
  async function load(file?: File) {
    if (!file) return
    busy(true)
    setError('')
    try {
      if (file.size > maxFileBytes) throw Error('仅检查 10 MiB 以内的文件。可压缩素材或手动核对。')
      if (!file.name.toLowerCase().endsWith('.' + q.file.split('.').at(-1)))
        throw Error('本题请选择与下载素材相同扩展名的文件。')
      const result = inspect(
        new Uint8Array(await file.arrayBuffer()),
        q,
        q.origin && auto ? material(q, true) : undefined,
      )
      if (show) setAgain(result)
      else if (sid && set) {
        const values = q.steps.map((step, i) => (!step.rule ? selected[i] || '' : result[i] ? 'yes' : ''))
        set({ fileChecks: result, values, inspected: true })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '文件读取失败，请手动复核。')
    } finally {
      busy(false)
    }
  }
  const count = checks ? Object.values(checks).filter(Boolean).length : 0
  return (
    <>
      {q.operation ? (
        <section class="lab-files local-lab">
          <div class="align wrap gap8">
            {library.embedded && location.protocol === 'file:' && (
              <a
                href={'./资料导航.html#wps-' + q.operation.n}
                target="_blank"
                rel="noopener"
                class="btn primary small"
              >
                <BookOpen size={16} />
                打开第 {pad(q.operation.n)} 套资料
              </a>
            )}
            <b>{q.file} · 本机素材</b>
          </div>
          <p>
            请在考生文件夹的副本上完成。下列分数按步骤分摊，供练习自评。图文和公式如有识别偏差，请以原卷为准。
          </p>
          {(!exam || show) && (
            <>
              <p>
                {q.operation.authored
                  ? '本套无单独的文字解析，提示根据题目和参考成品补写。'
                  : '操作提示来自本机解析，可与参考成品对照。'}
              </p>
              <details class="local-check">
                <summary>对照我的文件</summary>
                <Compare
                  no={q.operation.n}
                  preferred={q.topic === 'word' ? 'docx' : q.topic === 'sheet' ? 'xlsx' : 'pptx'}
                />
              </details>
            </>
          )}
        </section>
      ) : (
        <section class="lab-files">
          <div class="align wrap gap8">
            <button class="btn primary small" onClick={() => downloadLab(q, false)}>
              <ArrowDownToLine size={16} />
              下载素材
            </button>
            {auto > 0 && (
              <button class="btn outline small" disabled={loading} onClick={() => picker.current?.click()}>
                <FileSearch size={16} />
                {loading ? '检查中…' : show ? '再次检查文件' : '检查我的文件'}
              </button>
            )}
            {show && auto > 0 && (
              <button class="btn soft small" onClick={() => downloadLab(q, true)}>
                <FileCheck2 size={16} />
                {q.origin ? '公式参考' : '参考文件'}
              </button>
            )}
            <input
              ref={picker}
              hidden
              type="file"
              aria-label="选择已完成的文件"
              accept={'.' + q.file.split('.').at(-1)}
              onChange={(e) => {
                void load(e.currentTarget.files?.[0])
                e.currentTarget.value = ''
              }}
            />
          </div>
          {auto === 0 ? (
            <p>
              用 WPS 打开「{q.file}」，按下方提示完成并保存。本题按任务逐项自评，请在打印预览或放映中验收。
            </p>
          ) : (
            <>
              <p>
                用 WPS 编辑并保存「{q.file}」，再选回本机文件。仅在浏览器内检查，文件不上传。
                {show ? '重新检查不会改变已记录的分数。' : '也可逐项自评。重新检查会替换可检查项的勾选状态。'}
              </p>
              <p>
                支持辅助检查 {auto} 项，其余 {q.steps.length - auto} 项需自评。
                {q.topic === 'sheet'
                  ? '按参考公式结构匹配，等价写法请手动核对。'
                  : '不同版本的格式记录可能有差异，请逐项核实。'}
              </p>
              {q.origin && (
                <p>
                  检查“明细”表各公式列的第 2–9
                  行。请保留原始数据和表名。样式、图表、下拉与筛选等操作请手动验证。
                </p>
              )}
            </>
          )}
          {checks && (
            <div class="check-result" role="status">
              <CheckCircle2 size={16} />
              本次文件匹配 {count}/{auto} 项。{show ? '下方保留原评分。' : '请补充未核对项。'}
            </div>
          )}
          {error && (
            <div class="bad" role="alert">
              {error}
            </div>
          )}
        </section>
      )}
      <div class="lab-summary">
        <b>{show ? '逐项解析' : '逐项核对'}</b>
        <span>
          {selected.filter(Boolean).length} / {q.steps.length} 项
        </span>
      </div>
      {q.steps.map((step, i) => {
        const matched = checks?.[i]
        const status = selected[i]
        return (
          <div class="lab-step">
            <div class="align gap8">
              <strong>{pad(step.sourceNo ?? i + 1)}</strong>
              <span class="caption">{step.points} 分</span>
              <span class={'caption ' + (matched ? 'good' : matched === false ? 'warn' : '')}>
                {step.rule
                  ? matched === undefined
                    ? '可检查'
                    : matched
                      ? '文件已匹配'
                      : '请手动复核'
                  : '手动核对'}
              </span>
              {!exam && !show && (
                <button
                  class="link right"
                  onClick={() => setHelp(help.includes(i) ? help.filter((k) => k !== i) : [...help, i])}
                >
                  <Lightbulb size={15} />
                  {help.includes(i) ? '收起提示' : '操作提示'}
                </button>
              )}
            </div>
            <p>{step.text}</p>
            {step.figure && (
              <Figure data={step.figure} alt={'第 ' + (step.sourceNo ?? i + 1) + ' 项 · 题目附图'} />
            )}
            {(show || help.includes(i)) && <div class="step-hint">{step.hint}</div>}
            {show ? (
              <b class={status === 'yes' ? 'good' : 'bad'}>
                {status === 'yes'
                  ? `已达成 · ${step.points} 分`
                  : status === 'no'
                    ? '未达成 · 0 分'
                    : '未核对 · 0 分'}
              </b>
            ) : (
              <div class="step-buttons">
                <button
                  class={'step-yes' + (status === 'yes' ? ' active' : '')}
                  aria-pressed={status === 'yes'}
                  onClick={() => answer(i, status === 'yes' ? '' : 'yes')}
                >
                  <Check size={14} />
                  已达成
                </button>
                <button
                  class={'step-no' + (status === 'no' ? ' active' : '')}
                  aria-pressed={status === 'no'}
                  onClick={() => answer(i, status === 'no' ? '' : 'no')}
                >
                  <X size={14} />
                  未达成
                </button>
              </div>
            )}
          </div>
        )
      })}
      {!show && selected.filter(Boolean).length < q.steps.length && (
        <button class="link" onClick={() => set?.({ values: q.steps.map((_, j) => selected[j] || 'no') })}>
          其余项目记为未达成
        </button>
      )}
      {show && !q.origin && !q.operation && (
        <p class="caption">参考文件展示主要操作结果。目录、分页、动画等需在 WPS 中更新或放映复核。</p>
      )}
    </>
  )
}
