import { fromGroup } from './archive'
import { bank, courses, questions } from './index'
import { usePersonalProgress } from '../core/state'
import { maxPack, parsePack, type Pack, type LocalItem, type Volume } from '../core/pack'
import type { Subject } from '../core/model'
export const library: Pack & { embedded: boolean; error: string } = {
  items: [],
  checks: [],
  labs: [],
  embedded: false,
  error: '',
}
export const installed = () => library.items.length > 0
export const personalOf = (subject: Subject) => library.items.filter((q) => q.subject === subject)
export const fromVolume = (v: Volume, review = false) => {
  const pos = (q: LocalItem) => q.personal.refs.find(([code]) => code === v)?.[1] ?? 0
  return library.items
    .filter((q) => pos(q) > 0 && (review || !q.personal.review))
    .sort((a, b) => pos(a) - pos(b))
}
function attach(pack: Pack) {
  if (installed() || [...pack.items, ...pack.labs].some((q) => bank.has(q.id)))
    throw Error('检测到重复题号。')
  usePersonalProgress()
  library.items = pack.items
  library.checks = pack.checks
  library.labs = pack.labs
  for (const task of pack.labs) {
    courses.wps.push(task)
    questions.push(task)
    bank.set(task.id, task)
  }
  for (const q of pack.items) {
    // Compare each source by position, without copying its letter key. Some local editions replace individual questions.
    const [volume, n] = q.personal.refs[0]
    if (volume === 'r1' || volume === 'r2') {
      const src = fromGroup(volume === 'r1' ? 102 : 103)!.items[n - 1].origin
      if (q.explain === '本题按资料所列答案核对。') q.explain = src.reasoning
      if (q.kind === 'case')
        q.fields.forEach((f, i) => {
          f.why = src.fields[i].why
          f.prompt = src.fields[i].prompt
        })
    }
    if (q.personal.review) continue
    courses[q.subject].push(q)
    questions.push(q)
    bank.set(q.id, q)
  }
}
type Operation = 'read' | 'write' | 'remove'
function storage(action: Operation, text?: string): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const dbRequest = indexedDB.open('ncre-companion', 1)
    dbRequest.onupgradeneeded = () => dbRequest.result.createObjectStore('library')
    dbRequest.onerror = () => reject(dbRequest.error)
    dbRequest.onblocked = () => reject(Error('请关闭其他研习室标签页后重试。'))
    dbRequest.onsuccess = () => {
      const db = dbRequest.result
      db.onversionchange = () => db.close()
      try {
        const tx = db.transaction('library', action === 'read' ? 'readonly' : 'readwrite')
        const store = tx.objectStore('library')
        const request =
          action === 'read'
            ? store.get('current')
            : action === 'write'
              ? store.put(text, 'current')
              : store.delete('current')
        tx.oncomplete = () => {
          db.close()
          resolve(action === 'read' ? request.result : undefined)
        }
        tx.onabort = tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      } catch (e) {
        db.close()
        reject(e)
      }
    }
  })
}
const flag = 'ncre-room:companion-enabled'
export async function bootstrapLibrary() {
  const embedded = document.getElementById('personal-pack')
  if (embedded) {
    try {
      attach(parsePack(embedded.textContent || ''))
      library.embedded = true
    } catch {
      library.error = '未能读取内置题库。请重新生成个人版。'
    }
    embedded.remove()
    return
  }
  try {
    if (localStorage.getItem(flag) !== 'yes') return
    const text = await storage('read')
    if (text) attach(parsePack(text))
    else localStorage.removeItem(flag)
  } catch {
    library.error = '未能读取本机题库。已打开公开版，可重新导入。'
  }
}
export async function loadFile(file: File) {
  if (file.size > maxPack) throw Error('请选择小于 16 MiB 的个人题库 JSON。')
  const text = await file.text()
  parsePack(text)
  try {
    localStorage.setItem(flag, 'yes')
    await storage('write', text)
  } catch {
    try {
      if (!installed()) localStorage.removeItem(flag)
    } catch {}
    throw Error('浏览器无法保存题库。可用个人版 HTML 离线学习，或检查浏览器的站点存储设置。')
  }
}
export async function disconnect() {
  await storage('remove')
  localStorage.removeItem(flag)
}
