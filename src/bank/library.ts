import { courses, papers } from './index'
import { archiveLabs, fromGroup } from './archive'
import { fromVolume, library } from './personal'
import { caseNames, type Volume } from '../core/pack'
import { type Subject, type Question, range, pad } from '../core/model'

// The focus notes refer to the paper folders. The public files are the site's separate assessment exercises.
const wpsFocus = [
  [
    '论文与员工绩效',
    '核对标题级别和目录页码。表格先验证工龄的起算日，再筛选与标色。放映时逐一测试母版上的导航动作。',
  ],
  [
    '产品画册与手机销售',
    '先分节再设置页眉。用折扣临界值检查嵌套条件，刷新透视表后对照明细总额。按指定顺序试播海洋主题演示。',
  ],
  [
    '学位论文与工资核算',
    '分开检查封面、前言和正文的页码。工资表按条件计数并核实补贴资格，汇报图表注意标签单位。',
  ],
  [
    '牡丹图文与班级成绩',
    '处理图文环绕和水印。按班级排序后再分类汇总，核对并列名次。测试成语目录页与内容页双向跳转。',
  ],
  [
    '公文与分科成绩',
    '检查公文标题、正文与落款。文理科总分使用不同科目组合，回查筛选和分类汇总。确认宣传页的母版范围。',
  ],
  [
    '租赁合同与进销存',
    '合同签名处宜用制表位。商品编码查找要确认精确匹配，检查期末库存与预警线。区分版式和单页的修改范围。',
  ],
  [
    '论文题注与季度交易',
    '插图后更新题注、交叉引用及目录。查找字段和汇总范围要同步，筛选后复核季度合计。确认理财演示的放映顺序。',
  ],
  [
    '书稿与小分统计',
    '分清章节样式与普通正文。达标计数检查等于阈值的记录，透视表核对分类字段。试播导览中每个自定义方案。',
  ],
  [
    '居民手册与访客登记',
    '检查各节页眉和批注。访客时长要区分只有时刻与含有日期两种输入。年会演示在放映模式测试单击触发效果。',
  ],
  [
    '公司章程与销售分析',
    '多级编号关联标题样式。增长率使用上期作为分母，单独处理基期为零的记录。检查演示文件中的标识和页面风格。',
  ],
  [
    '种子植物与领用登记',
    '复查文档节边界和目录。领用表核对分类汇总金额，切片器应联动目标透视表。防溺水演示检查动作返回路径。',
  ],
  [
    '校对索引与量化考核',
    '区分目录、题注与索引域。考核表按院系核对汇总口径和缺失值。园林导览中的自定义放映要检查页序。',
  ],
  [
    '行业报告与新员工数据',
    '检查行业报告的目录和批注。清洗文本时留意编号前导零，用完整周年算工龄。苏轼生平页核实时间顺序及母版。',
  ],
  [
    '极光专题与订单运费',
    '标题与制表位按节复查。运费分开计算首重和续重，重点试算恰好等于首重的记录。北京主题演示保留原页序。',
  ],
  [
    '生产简报与服装销售',
    '长文档检查水印与引用。先定位价格列，再按地区和季度汇总，抽一项手算。演示稿按不同版式设置背景。',
  ],
  [
    '差旅报销与广州文化',
    '本套没有新增文字题，整卷另配模拟卷 01 的阅读指南。报销表核对凭证编号、日期和分类汇总，演示检查分节及放映顺序。',
  ],
]
const embeddedFocus = [
  '先算指纹图像的字节数，再分别计算串口和网络传输时间。区分端口配置、数据寄存器和键盘扫描的位序。',
  '从引脚复用、串口与定时器时基入手。分清预分频字段和实际除数，核对异常入口、运行模式及栈指针。',
  '数码管先分清共阴与位选极性。将按键码拆成高低两个字节，分别定位行列，再依据完整串口帧算有效吞吐量。',
  '每像素位数先换成字节。区分单帧、每秒与整段影像的容量，按键按低有效逐位判断，RTC 计数留意加一。',
  '核对控制位与状态位的差异。串口帧要算上校验位。语音数据按采样频率、位深、声道和时长逐项相乘。',
  '用地址区号乘窗口大小求片选首地址。按输入时钟倒推装载值，分开计算定时器周期、语音采样周期和传输时间。',
]
export const kitCount = (sub: Subject) => (sub === 'wps' ? 16 : 6)
export type Kit = {
  n: number
  sub: Subject
  title: string
  tip: string
  items: Question[]
  substitutions: string[]
  local: boolean
}
const pools = new Map<boolean, Question[][]>()
// Ensure a complete 10+10 paper. Distribute each topic across folders independently of the archive ordering.
function choicePool(local: boolean) {
  const hit = pools.get(local)
  if (hit) return hit
  const source = local ? fromVolume('w400') : []
  const pub = courses.wps.filter((q) => q.kind === 'choice' && !q.personal)
  const common = source.filter((q) => q.topic === 'common')
  const pro = source.filter((q) => q.topic !== 'common')
  const list = [...common, ...pub.filter((q) => q.topic === 'common')]
  const technical = [...pro, ...pub.filter((q) => q.topic !== 'common')].slice(0, 160)
  const decks = range(16).map(() => [] as Question[])
  for (const [index, q] of list.slice(0, 160).entries()) decks[index % 16].push(q)
  let offset = 0
  for (const t of ['basics', 'word', 'sheet', 'slides']) {
    for (const q of technical.filter((row) => row.topic === t)) decks[offset++ % 16].push(q)
  }
  // Stable shuffle within each half, using the same ID and key on future attempts.
  const mix = (q: Question) =>
    Array.from(q.id).reduce((a, b) => Math.imul(a ^ b.charCodeAt(0), 16777619) >>> 0, 2166136261)
  for (const deck of decks)
    deck.sort((a, b) => Number(b.topic === 'common') - Number(a.topic === 'common') || mix(a) - mix(b))
  pools.set(local, decks)
  return decks
}
export function archiveVolume(n: number) {
  return ('r' + n) as Volume
}
export function kit(sub: Subject, n: number, personal = false): Kit {
  if (!Number.isInteger(n) || n < 1 || n > kitCount(sub)) throw Error('套号越界')
  const substitutions: string[] = []
  const title = sub === 'wps' ? wpsFocus[n - 1][0] : caseNames[n - 1]
  const tip = sub === 'wps' ? wpsFocus[n - 1][1] : embeddedFocus[n - 1]
  if (sub === 'wps') {
    const local = personal && fromVolume('w400').length > 0
    const items = [...choicePool(local)[n - 1]]
    if (local && items.some((q) => !q.personal))
      substitutions.push('单选含 ' + items.filter((q) => !q.personal).length + ' 道公开配套题')
    if (n === 16) {
      items.push(papers.wps[0].items.find((q) => q.kind === 'lab' && q.topic === 'word')!)
      substitutions.push('文字补练取自模拟卷 01')
    }
    for (const pub of archiveLabs.filter((q) => q.origin?.set === n)) {
      const original =
        local && library.labs.find((task) => task.operation?.n === n && task.topic === pub.topic)
      if (local && !original)
        substitutions.push({ word: '文字', sheet: '表格', slides: '演示' }[pub.topic] + '使用公开配套任务')
      items.push(original || pub)
    }
    return { sub, n, items, title, tip, local, substitutions }
  }
  const publicItems =
    n <= 2 ? fromGroup(n + 101)!.items : courses.embedded.filter((q) => q.paper === n + 200 && !q.personal)
  const privateItems = personal ? fromVolume(archiveVolume(n), true) : []
  const local = privateItems.length === 61
  const items = publicItems.map((q, i) => {
    if (!local) return q
    const match = privateItems[i]
    if (match.personal.review) {
      substitutions.push(
        (i < 40 ? '单选 ' + (i + 1) : i < 60 ? '填空 ' + (i - 39) : '综合题') + ' 有疑点，使用同位置配套题',
      )
      return q
    }
    return match
  })
  return { sub, n, title, tip, items, local, substitutions }
}
export const kitLabel = (v: Kit) =>
  (v.sub === 'wps' ? 'WPS' : '嵌入式') + (v.local ? ' 本机' : ' 配套') + ' ' + pad(v.n)
export const kitUrl = (sub: Subject, n: number, local = false) => sub + '-' + n + (local ? '-local' : '')
