import { additional } from './sets'
import { archiveOf } from './archive'
import { set1 } from './embedded1'
import { set2 } from './embedded2'
import { set3 } from './embedded3'
import { set4 } from './embedded4'
import { set5 } from './embedded5'
import { set6 } from './embedded6'
import { wpsChoices } from './wps'
import { moreWpsChoices } from './wpsB'
import { labs, projects } from './labs'
import { type Paper, type Question, type Subject, type Topic } from '../core/model'
export const papers: Record<Subject, Paper[]> = {
  wps: [...wpsChoices, ...moreWpsChoices].map((items, i) => ({
    subject: 'wps',
    no: i + 1,
    title: projects[i].name,
    items: [...items, ...labs(i + 1)],
  })),
  embedded: [set1, set2, set3, set4, set5, set6].map((items, i) => ({
    subject: 'embedded',
    no: i + 1,
    title: ['温室采集站', '矩阵键盘', '图像显示终端', '双缓冲记录仪', '低功耗环境标签', '采集面板联调'][i],
    items,
  })),
}
export const courses: Record<Subject, Question[]> = {
  wps: [...papers.wps.flatMap((p) => p.items), ...archiveOf('wps'), ...additional.wps],
  embedded: [...papers.embedded.flatMap((p) => p.items), ...archiveOf('embedded'), ...additional.embedded],
}
export const questions = [...courses.wps, ...courses.embedded]
export const bank = new Map(questions.map((q) => [q.id, q]))
export const getItems = (ids: string[]) => ids.map((id) => bank.get(id)!)
export const quick = (subject: Subject, topic?: Topic) =>
  courses[subject].filter((q) => (!topic || q.topic === topic) && q.kind !== 'case' && q.kind !== 'lab')
export function sectionOf(q: Question) {
  if (q.kind === 'lab') return { word: '文字操作', sheet: '表格操作', slides: '演示操作' }[q.topic]
  if (q.kind === 'choice')
    return q.topic === 'common' ? '公共基础' : q.subject === 'wps' ? 'WPS 单选' : '单项选择'
  return q.kind === 'case' ? '综合题' : '填空题'
}
