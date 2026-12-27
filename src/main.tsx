import { render } from 'preact'
import { useEffect } from 'preact/hooks'
import { Provider, useApp } from './app-state'
import { TopBar, Footer, ConfirmDialog, Settings, Status } from './views/common'
import { Home, Papers } from './views/home'
import { Archive } from './views/archive'
import { Library } from './views/library'
import { Study } from './views/study'
import { Tools } from './views/tools'
import { Review, LearningHistory } from './views/review'
import { Practice, Report } from './views/session'
import { subjects } from './core/model'
import './styles.css'
import './archive.css'
import './library.css'
import { bootstrapLibrary } from './bank/personal'

const pages = {
  home: Home,
  study: Study,
  archive: Archive,
  library: Library,
  papers: Papers,
  tools: Tools,
  review: Review,
  history: LearningHistory,
  practice: Practice,
  report: Report,
}
function App() {
  const { route, sub, toast, showSettings } = useApp()
  const Current = pages[route.page]
  useEffect(() => {
    document.title = subjects[sub].short + ' · 等考研习室'
    if (route.page === 'papers' && route.arg) {
      requestAnimationFrame(() =>
        document.getElementById('paper-' + route.arg)?.scrollIntoView({ block: 'center' }),
      )
    }
  }, [route, sub])
  return (
    <>
      <a
        href="#content"
        class="skip"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('content')?.focus()
        }}
      >
        跳到内容
      </a>
      {route.page !== 'practice' && <TopBar />}
      <Status />
      <main class={route.page === 'practice' ? 'in-session' : ''} id="content" tabIndex={-1}>
        <Current key={sub + route.page} />
      </main>
      {route.page !== 'practice' && <Footer />}
      {showSettings && <Settings />}
      <ConfirmDialog />
      {toast && (
        <div class="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
void bootstrapLibrary().then(() =>
  render(
    <Provider>
      <App />
    </Provider>,
    document.getElementById('app')!,
  ),
)
if (location.protocol !== 'file:' && window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}
