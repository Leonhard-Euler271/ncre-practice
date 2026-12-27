import { type ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ArrowRight,
  ChevronRight,
  X,
  BookOpen,
  Star,
  Target,
  Sun,
  Moon,
  Monitor,
  Settings2,
  Home,
  ClipboardList,
  NotebookPen,
  History,
  FlaskConical,
  HardDrive,
  Download,
  Upload,
  Boxes,
  Cpu,
  FileText,
  Sheet,
  Presentation,
  Network,
  Database,
  Layers,
  CodeXml,
  BookMarked,
  ExternalLink,
  TriangleAlert,
  Library,
} from 'lucide-preact'
import { useApp, go, type Page } from '../app-state'
import { subjects, type Topic, type Subject, today } from '../core/model'
import { decode, maxBackup, type AppData } from '../core/state'
import { bank } from '../bank'
import { download } from '../core/files'
import { Mark } from './art'

export const topicIcons = {
  common: Boxes,
  basics: Layers,
  word: FileText,
  sheet: Sheet,
  slides: Presentation,
  digital: Network,
  arm: Cpu,
  hardware: Database,
  os: Layers,
  tools: CodeXml,
}
const nav = [
  ['home', '学习首页', Home, '首页'],
  ['study', '专项练习', BookOpen, '专项'],
  ['archive', '历年题解', Library, '历年'],
  ['papers', '模拟考场', ClipboardList, '模考'],
  ['tools', '互动实验', FlaskConical, '实验'],
  ['review', '复习空间', BookMarked, '复习'],
  ['history', '学习记录', History, '记录'],
] as const
export function TopicIcon({ topic }: { topic: Topic }) {
  const Icon = topicIcons[topic]
  return (
    <span class={`topic-symbol ${topic}`}>
      <Icon size={21} />
    </span>
  )
}
export function TopBar() {
  const { sub, choose, route, settings, patch } = useApp()
  return (
    <header class="global">
      <div class="global-inner">
        <button class="brand" onClick={() => go('home')}>
          <Mark />
          <span>等考研习室</span>
        </button>
        <nav aria-label="主导航">
          {nav.map(([id, name, Icon, short]) => (
            <a
              href={'#' + id}
              class={route.page === id || (route.page === 'library' && id === 'papers') ? 'active' : ''}
              aria-current={
                route.page === id || (route.page === 'library' && id === 'papers') ? 'page' : undefined
              }
              title={name}
            >
              <Icon size={17} />
              <span class="nav-full">{name}</span>
              <span class="nav-short">{short}</span>
            </a>
          ))}
        </nav>
        <div class="align gap8 right">
          <div class="subject-switch" role="group" aria-label="切换科目">
            {(['wps', 'embedded'] as const).map((s) => (
              <button aria-pressed={sub === s} onClick={() => choose(s)}>
                {subjects[s].short}
              </button>
            ))}
          </div>
          <button
            class="icon desktop-icon"
            onClick={() =>
              patch({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' })
            }
            title="切换明暗主题"
            aria-label="切换明暗主题"
          >
            <Moon class="day-icon" size={19} />
            <Sun class="night-icon" size={19} />
          </button>
          <button class="icon" onClick={() => settings(true)} title="设置与备份" aria-label="设置与备份">
            <Settings2 size={20} />
          </button>
        </div>
      </div>
    </header>
  )
}
export function PageHeading({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children?: ComponentChildren
}) {
  const { sub } = useApp()
  return (
    <div class="page-heading">
      <div>
        <div class="align gap12">
          <h1>{title}</h1>
          <span class="badge pale">{subjects[sub].short}</span>
        </div>
        <p>{subtitle}</p>
      </div>
      <div class="align gap10 wrap">{children}</div>
    </div>
  )
}
export function SectionTitle({
  title,
  icon: Icon,
  more,
  onClick,
  children,
}: {
  title: string
  icon?: typeof BookOpen
  more?: string
  onClick?: () => void
  children?: ComponentChildren
}) {
  return (
    <div class="section-head">
      <h2>
        {Icon && <Icon size={19} />}
        {title}
      </h2>
      {children}
      {more && (
        <button class="more" onClick={onClick}>
          {more}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  )
}
export function Empty({
  title,
  hint,
  button = '去练习',
  to = 'study',
  click,
  icon: Icon = BookOpen,
}: {
  title: string
  hint: string
  button?: string
  to?: Page
  click?: () => void
  icon?: typeof BookOpen
}) {
  return (
    <div class="empty">
      <div class="empty-icon">
        <Icon size={33} />
      </div>
      <h3>{title}</h3>
      <p>{hint}</p>
      {button && (
        <button class="btn outline small" onClick={click || (() => go(to))}>
          {button}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  )
}
export function Ring({
  value,
  max,
  size = 118,
  children,
}: {
  value: number
  max: number
  size?: number
  children: ComponentChildren
}) {
  const length = Math.PI * 2 * 52
  return (
    <div class="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 118 118" aria-hidden="true">
        <circle class="track" cx="59" cy="59" r="52" />
        <circle
          class="ring-value"
          cx="59"
          cy="59"
          r="52"
          stroke-linecap="round"
          stroke-dasharray={`${length} ${length}`}
          stroke-dashoffset={length * (1 - Math.min(1, value / Math.max(max, 1)))}
          opacity={value ? 1 : 0}
        />
      </svg>
      <div>{children}</div>
    </div>
  )
}
export function Meter({ value }: { value: number }) {
  return (
    <div
      class="meter"
      role="progressbar"
      aria-label="完成进度"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={value}
    >
      <i style={{ width: Math.min(100, value) + '%' }} />
    </div>
  )
}
export function Modal({
  title,
  description,
  children,
  close,
  large = false,
}: {
  title: string
  description?: string
  children: ComponentChildren
  close: () => void
  large?: boolean
}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = box.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={box}
      class={large ? 'modal wide' : 'modal'}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.currentTarget === e.target) {
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
        }
      }}
    >
      <div class="modal-head">
        <h2>{title}</h2>
        <button aria-label="关闭" class="icon" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {description && <p class="modal-help">{description}</p>}
      {children}
    </dialog>
  )
}
export function ToggleStar({ id }: { id: string }) {
  const { course, edit, message } = useApp()
  const active = course.stars.includes(id)
  return (
    <button
      class={'icon labelled' + (active ? ' gold' : '')}
      aria-pressed={active}
      aria-label={active ? '取消收藏' : '收藏题目'}
      title={active ? '取消收藏' : '收藏题目'}
      onClick={() => {
        edit((c) => ({ ...c, stars: active ? c.stars.filter((s) => s !== id) : [id, ...c.stars] }))
        message(active ? '已取消收藏' : '已加入复习空间 · 收藏')
      }}
    >
      <Star size={18} fill={active ? 'currentColor' : 'none'} />
      <span>{active ? '已收藏' : '收藏'}</span>
    </button>
  )
}
export function Note({ id, auto = false }: { id: string; auto?: boolean }) {
  const { course, edit } = useApp()
  const value = course.notes[id] || ''
  return (
    <div class="note">
      <div class="align gap8">
        <NotebookPen size={16} />
        <b>我的笔记</b>
        <span class="caption right">{value.length} / 4000</span>
      </div>
      <textarea
        aria-label="我的笔记"
        autoFocus={auto}
        value={value}
        placeholder="写下易错点、公式或自己的解法…"
        maxLength={4000}
        onInput={(e) => {
          const text = e.currentTarget.value
          edit((c) => {
            const notes = { ...c.notes }
            if (text) notes[id] = text
            else delete notes[id]
            return { ...c, notes }
          })
        }}
      />
    </div>
  )
}
export function OfficialLinks({ sub }: { sub: Subject }) {
  return (
    <div class="official-links">
      <a href={subjects[sub].syllabus} target="_blank" rel="noopener noreferrer">
        {subjects[sub].year} 版考试大纲 <ExternalLink size={13} />
      </a>
      {sub === 'wps' && (
        <a
          href="https://ncre.neea.edu.cn/res/Home/2412/7dad16783ce29eb4d7d097e962361321.pdf"
          target="_blank"
          rel="noopener noreferrer"
        >
          公共基础大纲 <ExternalLink size={13} />
        </a>
      )}
      <a href={subjects[sub].sample} target="_blank" rel="noopener noreferrer">
        官方样题 <ExternalLink size={13} />
      </a>
    </div>
  )
}
export function Footer() {
  const { sub } = useApp()
  return (
    <footer>
      <div class="align gap8">
        <span>等考研习室</span>
        <span>·</span>
        <span>独立学习项目 · 样题与历年资料均标注来源</span>
      </div>
      <OfficialLinks sub={sub} />
      <a href="https://github.com/Leonhard-Euler271/ncre-practice" target="_blank" rel="noopener noreferrer">
        GitHub <ExternalLink size={13} />
      </a>
    </footer>
  )
}
export function Status() {
  const { storage, settings } = useApp()
  if (storage === 'ok') return null
  const labels = {
    disabled: '此浏览器不允许本地存储。关闭前请导出备份。',
    invalid: '原学习记录无法读取，已保留原数据。可先导出原文件，再选择恢复。',
    full: '浏览器存储空间不足，最新作答仅在当前页面。请先导出备份。',
    conflict: '其他标签页已修改记录。本页已暂停写入。请先备份本页，再刷新以使用其他页面的记录。',
  }
  return (
    <div class="alert" role="alert">
      <TriangleAlert size={16} />
      {labels[storage]}
      <button class="link" onClick={() => settings(true)}>
        设置与备份
      </button>
    </div>
  )
}
export function ConfirmDialog() {
  const { confirmation: q, confirm } = useApp()
  if (!q) return null
  return (
    <Modal title={q.title} close={() => confirm(null)}>
      <p class="confirm-copy">{q.body}</p>
      <div class="modal-actions">
        <button class="btn outline" onClick={() => confirm(null)}>
          取消
        </button>
        <button
          class={'btn ' + (q.danger ? 'danger' : 'primary')}
          onClick={() => {
            confirm(null)
            q.action()
          }}
        >
          {q.ok}
        </button>
      </div>
    </Modal>
  )
}

export function Settings() {
  const { settings, data, patch, storage, restore, rawBad, sub } = useApp()
  const picker = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState(String(data.goal))
  const [imported, setImported] = useState<AppData | null>(null)
  const [error, setError] = useState('')
  const close = () => settings(false)
  function backup() {
    download('ncre-backup-' + today() + '.json', JSON.stringify(data), 'application/json')
  }
  async function load(file?: File) {
    if (!file) return
    setError('')
    setImported(null)
    try {
      if (file.size > maxBackup * 3) throw Error()
      setImported(decode(await file.text(), bank))
    } catch {
      setError('无法识别该备份，文件不完整、过大或与题库版本不匹配。原记录未变更。')
    }
  }
  return (
    <Modal title="设置与备份" close={close}>
      <div class="settings">
        <h3>
          <Target size={17} />
          每日目标
        </h3>
        <div class="align gap10">
          <input
            type="number"
            min={1}
            max={100}
            value={target}
            aria-label="每日目标题数"
            onInput={(e) => setTarget(e.currentTarget.value)}
          />
          <span>题 / 每科</span>
          <button
            class="btn small soft right"
            disabled={!/^(100|[1-9]\d?)$/.test(target) || Number(target) === data.goal}
            onClick={() => patch({ goal: Number(target) })}
          >
            {Number(target) === data.goal ? '已设置' : '保存目标'}
          </button>
        </div>
        <h3>
          <Sun size={17} />
          外观
        </h3>
        <div class="segments">
          {(['light', 'dark', 'system'] as const).map((theme, i) => {
            const I = [Sun, Moon, Monitor][i]
            return (
              <button aria-pressed={theme === data.theme} onClick={() => patch({ theme })}>
                <I size={16} />
                {['浅色', '深色', '跟随系统'][i]}
              </button>
            )
          })}
        </div>
        <h3>
          <HardDrive size={17} />
          学习数据
        </h3>
        <p>
          作答、错题、笔记和每科最近 60
          次交卷记录保存在当前浏览器。换设备、挪动离线文件或清理缓存前，请导出备份。选择的 WPS
          文件不会上传，也不写入备份。
        </p>
        {storage !== 'ok' && (
          <p class="bad">本地存储出现问题，请先备份。恢复时会覆盖此浏览器中的两科记录。</p>
        )}
        {rawBad && (
          <button class="link" onClick={() => download('ncre-original.json', rawBad)}>
            下载无法解析的原始数据
          </button>
        )}
        <div class="align wrap gap10">
          <button class="btn primary" onClick={backup}>
            <Download size={16} />
            导出备份
          </button>
          <button class="btn outline" onClick={() => picker.current?.click()}>
            <Upload size={16} />
            导入备份
          </button>
          <input
            type="file"
            hidden
            aria-label="选择备份文件"
            ref={picker}
            accept="application/json,.json"
            onChange={(e) => {
              void load(e.currentTarget.files?.[0])
              e.currentTarget.value = ''
            }}
          />
        </div>
        {error && (
          <p role="alert" class="bad">
            {error}
          </p>
        )}
        {imported && (
          <div class="notice">
            <strong>将覆盖本机两科数据</strong>
            <p>
              备份中含 {Object.values(imported.courses).reduce((n, c) => n + c.history.length, 0)} 次交卷、
              {Object.values(imported.courses).reduce((n, c) => n + Object.keys(c.notes).length, 0)}{' '}
              条笔记。已截止的模考会自动交卷。建议先导出本机记录。
            </p>
            <div class="align gap8">
              <button
                class="btn small danger"
                onClick={() => {
                  if (restore(imported)) {
                    close()
                    go('home')
                  } else setError('未能写入浏览器存储，原记录已保留。检查可用空间和浏览器权限后重试。')
                }}
              >
                确认覆盖并恢复
              </button>
              <button class="btn small outline" onClick={() => setImported(null)}>
                取消
              </button>
            </div>
          </div>
        )}
        <h3>
          <Library size={17} />
          题库与资料
        </h3>
        <p>
          v1.2.0 · 套卷训练、历年题解和两科各 6
          套原创模拟卷，题型与分值依据教育部教育考试院公布的大纲。操作题为文件辅助检查与自评，得分仅用于学习。
        </p>
        <OfficialLinks sub={sub} />
        <div class="align gap12 wrap">
          <a
            class="link"
            href="https://github.com/Leonhard-Euler271/ncre-practice/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
          >
            下载离线版 <ExternalLink size={13} />
          </a>
          <button
            class="link"
            onClick={() =>
              download(
                'THIRD_PARTY_NOTICES.txt',
                document.getElementById('licenses')!.textContent!,
                'text/plain;charset=utf-8',
              )
            }
          >
            第三方许可
          </button>
        </div>
      </div>
    </Modal>
  )
}
