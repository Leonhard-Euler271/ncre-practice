import { createContext, type ComponentChildren } from 'preact'
import { useCallback, useContext, useEffect, useRef, useState } from 'preact/hooks'
import { bank, sectionOf } from './bank'
import {
  initialData,
  decode,
  closeExpired,
  storageKey,
  submit,
  newSession,
  expired,
  type Session,
  type Course,
  type AppData,
  type Attempt,
} from './core/state'
import { syllabusTopics, type Subject, type Question } from './core/model'
import { grade } from './core/grading'

export type Page =
  'home' | 'study' | 'archive' | 'library' | 'papers' | 'review' | 'history' | 'tools' | 'practice' | 'report'
export type ReviewTab = 'wrong' | 'stars' | 'notes' | 'due' | 'all'
export type CourseUpdate = (c: Course) => Course
export type Confirmation = { title: string; body: string; ok: string; action: () => void; danger?: boolean }
type Request = { qs: Question[]; title: string; mode: Session['mode'] }
export type Route = { page: Page; arg: string }
const parseRoute = (): Route => {
  const [name, arg = ''] = location.hash.slice(1).split('/')
  const page = [
    'home',
    'study',
    'archive',
    'library',
    'papers',
    'review',
    'history',
    'tools',
    'practice',
    'report',
  ].includes(name)
    ? (name as Page)
    : 'home'
  return { page, arg }
}
export function go(page: Page, arg = '') {
  const next = '#' + page + (arg ? '/' + arg : '')
  if (next !== location.hash) location.hash = next
  window.scrollTo(0, 0)
}
export const isScored = (q: Question, c: Course) => !!c.progress[q.id]
export function stats(qs: Question[], c: Course) {
  const done = qs.filter((q) => isScored(q, c))
  const right = done.filter((q) => c.progress[q.id].last === q.points).length
  const total = qs.length
  return {
    total,
    done: done.length,
    right,
    pct: total ? Math.round((done.length / total) * 100) : 0,
    rate: done.length ? Math.round((right / done.length) * 100) + '%' : '—',
  }
}
type Interface = {
  route: Route
  data: AppData
  sub: Subject
  course: Course
  session: Session | null
  storage: 'ok' | 'disabled' | 'full' | 'invalid' | 'conflict'
  rawBad: string | null
  patch: (change: Partial<AppData>) => void
  edit: (change: CourseUpdate) => void
  choose: (s: Subject) => void
  message: (s: string) => void
  confirm: (q: Confirmation | null) => void
  confirmation: Confirmation | null
  settings: (show: boolean) => void
  showSettings: boolean
  launch: (qs: Question[], title: string, mode?: Session['mode']) => void
  submitNow: () => void
  switchSession: () => void
  restore: (value: AppData) => boolean
  toast: string
}
const AppContext = createContext<Interface>(null!)
export const useApp = () => useContext(AppContext)
export function Provider({ children }: { children: ComponentChildren }) {
  const [boot] = useState(() => {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(storageKey)
      if (raw) return { data: decode(raw, bank), raw, status: 'ok' as const }
      localStorage.setItem(storageKey + '-probe', '1')
      localStorage.removeItem(storageKey + '-probe')
      return { data: initialData(), raw, status: 'ok' as const }
    } catch {
      return { data: initialData(), raw, status: raw ? ('invalid' as const) : ('disabled' as const) }
    }
  })
  const [data, setData] = useState(boot.data)
  const latest = useRef(data)
  const saved = useRef(boot.raw)
  const [storage, setStorage] = useState<Interface['storage']>(boot.status)
  const storeStatus = useRef<Interface['storage']>(storage)
  const [route, routeTo] = useState(parseRoute)
  const [toast, showToast] = useState('')
  const toastId = useRef<number>(0)
  const [confirmation, confirm] = useState<Confirmation | null>(null)
  const [showSettings, settings] = useState(false)
  const sub = data.subject,
    course = data.courses[sub],
    session = course.current
  const message = useCallback((text: string) => {
    showToast(text)
    window.clearTimeout(toastId.current)
    toastId.current = window.setTimeout(() => showToast(''), 3600)
  }, [])
  function keepStatus(status: Interface['storage']) {
    setStorage(status)
    storeStatus.current = status
  }
  const persist = useCallback((value: AppData, replace = false) => {
    if (value === latest.current && !replace) return true
    let success = false
    if (replace || !['disabled', 'invalid', 'conflict'].includes(storeStatus.current)) {
      try {
        if (!replace && localStorage.getItem(storageKey) !== saved.current) keepStatus('conflict')
        else {
          const text = JSON.stringify(value)
          localStorage.setItem(storageKey, text)
          saved.current = text
          success = true
          keepStatus('ok')
        }
      } catch {
        keepStatus('full')
      }
    }
    if (!replace || success) {
      latest.current = value
      setData(value)
    }
    return success
  }, [])
  const patch = (value: Partial<AppData>) => persist({ ...latest.current, ...value })
  const edit = (change: CourseUpdate) => {
    const current = latest.current
    if (sub !== current.subject) return
    const c = current.courses[sub]
    if (c.current && expired(c.current)) {
      saveExpired()
      return
    }
    const next = change(c)
    if (next !== c) patch({ courses: { ...current.courses, [sub]: next } })
  }
  const saveExpired = useCallback(() => {
    const d = latest.current,
      next = closeExpired(d, bank)
    if (d === next) return
    const changed = next.courses[d.subject] !== d.courses[d.subject]
    persist(next)
    message('模拟考试时间已到，已按截止时的答案交卷。')
    if (changed && parseRoute().page === 'practice') {
      confirm(null)
      go('report', next.courses[d.subject].history[0].id)
    }
  }, [message, persist])
  useEffect(() => {
    function syncRoute() {
      routeTo(parseRoute())
      confirm(null)
      settings(false)
      window.scrollTo(0, 0)
    }
    function syncStorage(e: StorageEvent) {
      if ((e.key === storageKey || e.key === null) && e.newValue !== saved.current) keepStatus('conflict')
    }
    saveExpired()
    const timer = window.setInterval(saveExpired, 1000)
    window.addEventListener('hashchange', syncRoute)
    window.addEventListener('storage', syncStorage)
    window.addEventListener('focus', saveExpired)
    document.addEventListener('visibilitychange', saveExpired)
    return () => {
      window.removeEventListener('hashchange', syncRoute)
      window.removeEventListener('storage', syncStorage)
      window.removeEventListener('focus', saveExpired)
      document.removeEventListener('visibilitychange', saveExpired)
      window.clearInterval(timer)
    }
  }, [saveExpired])
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme:dark)')
    function applyTheme() {
      document.documentElement.dataset.theme =
        data.theme === 'system' ? (media.matches ? 'dark' : 'light') : data.theme
    }
    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [data.theme])
  useEffect(() => {
    if (route.page === 'study' && route.arg) {
      const target = (['wps', 'embedded'] as const).find((s) =>
        syllabusTopics[s].some((t) => t === route.arg),
      )
      if (target && target !== latest.current.subject) patch({ subject: target })
    }
    if (route.page === 'library') {
      const target = route.arg.split('-')[0]
      if ((target === 'wps' || target === 'embedded') && target !== latest.current.subject)
        patch({ subject: target })
    }
  }, [route])
  function choose(s: Subject) {
    if (s === sub) return
    patch({ subject: s })
    if (route.page === 'practice' || route.page === 'report' || route.arg)
      go(route.page === 'practice' || route.page === 'report' ? 'home' : route.page)
  }
  function switchSession() {
    if (latest.current.courses[sub].current) go('practice')
    else go('home')
  }
  function startNow({ qs, title, mode }: Request) {
    if (!qs.length || latest.current.subject !== sub) return
    // Keep each answer-card section consecutive, starting with the highest-priority item.
    const order = [...new Set(qs.map(sectionOf))]
    const grouped = order.flatMap((name) => qs.filter((q) => sectionOf(q) === name))
    const current = newSession(grouped, title, mode)
    if (
      route.page === 'library' &&
      route.arg.length <= 64 &&
      /^(?:wps|embedded)(?:-[a-z0-9]+)*$/.test(route.arg)
    )
      current.fromLibrary = route.arg
    edit((c) => ({ ...c, current }))
    go('practice')
  }
  function launch(qs: Question[], title: string, mode: Session['mode'] = 'practice') {
    if (!qs.length) {
      message('当前范围内暂无可练习的题目。')
      return
    }
    const s = latest.current.courses[sub].current
    if (s?.mode === 'exam') {
      confirm({
        title: '有一场模拟考试正在计时',
        body: '请先完成或提交这场考试。同科目开始新练习会覆盖答卷。',
        ok: '回到考场',
        action: switchSession,
      })
      return
    }
    const warning = s
      ? `将替换未交卷的「${s.title}」。已检查的题目、收藏和笔记会保留，其余作答草稿将被清除。`
      : ''
    const start = () => startNow({ qs, title, mode })
    if (mode === 'exam' || s) {
      confirm({
        title: mode === 'exam' ? '开始 120 分钟模考？' : '替换当前练习？',
        body:
          (mode === 'exam'
            ? '离开页面仍会继续计时，时间到自动交卷。交卷前不显示答案和解析。' +
              (sub === 'wps' ? '操作题需要使用 WPS，按检查结果和自评计分。' : '填空及综合题按空计分。')
            : '') + (warning ? '\n' + warning : ''),
        ok: mode === 'exam' ? '开始计时' : '替换并开始',
        action: start,
        danger: !!s,
      })
    } else start()
  }
  function submitNow() {
    const c = latest.current.courses[sub]
    const s = c.current
    if (!s || sub !== latest.current.subject) return
    const todo = s.ids.filter((id) => !grade(bank.get(id)!, s.answers[id]).complete).length
    confirm({
      title: '确认交卷？',
      body: todo
        ? `还有 ${todo} 道题未完成，空白部分得 0 分。${s.mode === 'exam' ? '未答题也会进入错题本。' : '完全未作答的练习题不会计入学习进度。'}`
        : '所有题目都已作答。交卷后可逐题查看结果与解析。',
      ok: '确认交卷',
      action: () => {
        if (latest.current.courses[sub].current?.id !== s.id) return
        edit((prev) => submit(prev, bank))
        go('report', s.id)
      },
    })
  }

  return (
    <AppContext.Provider
      value={{
        data,
        route,
        sub,
        course,
        session,
        storage,
        rawBad: boot.status === 'invalid' ? boot.raw : null,
        patch,
        edit,
        choose,
        confirm,
        confirmation,
        launch,
        message,
        toast,
        settings,
        showSettings,
        submitNow,
        switchSession,
        restore: (value) => persist(closeExpired(value, bank), true),
      }}
    >
      {children}
    </AppContext.Provider>
  )
}
export const lastScore = (s: Attempt) =>
  s.ids.reduce((n, id) => n + grade(bank.get(id)!, s.answers[id]).points, 0)
