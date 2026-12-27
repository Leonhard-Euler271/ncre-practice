import { type Question, type Subject, type Field } from '../../core/model'

export const archiveTypes = {
  official: '官方样题',
  paper: '第三方旧题',
  recall: '考后回忆',
  lesson: '讲解索引',
} as const
export type Source = { name: string; url: string; pdf?: string; note: string }
const neea = (subject: string, number: string, pdf: string, note: string): Source => ({
  name: '教育部教育考试院 · ' + subject,
  url: 'https://ncre.neea.edu.cn/html1/report/2501/' + number + '-1.htm',
  pdf: 'https://ncre.neea.edu.cn/res/Home/' + pdf + '.pdf',
  note,
})
export const sources = {
  common: neea(
    '二级公共基础知识',
    '104',
    '2501/97a71e7b1ce6d63d679828cb9bfada54',
    '题目在第 1–3 页，答案在第 4 页。',
  ),
  wps: neea(
    '二级 WPS',
    '86',
    '2508/a1a667aaf0c4fe94703259727083ec6b',
    '第 1–3 页是单选，第 3–7 页是操作题。第 8 页未列操作答案，下文的步骤由本站编写。',
  ),
  embedded: neea(
    '三级嵌入式',
    '76',
    '2504/29e5599f68344207190ccf00545af858',
    '采用考试院当前链接的修订稿。题目在第 1–12 页，寄存器表在第 13–15 页，参考答案在第 16–17 页。',
  ),
  e15: {
    name: '无忧考网 · 三级嵌入式旧题',
    url: 'https://m.51test.net/show/4940977.html',
    note: '2015 年 3 月 4 日刊载。按原页三大题分别编号。整卷未标注考试年月。',
  },
  e14case: {
    name: '无忧考网 · 机械控制器综合题',
    url: 'https://m.51test.net/show/7681178.html',
    note: '2016 年刊载，标题标作 2014 年。与旧题全卷综合题重复，只收录一次。',
  },
  e14: {
    name: '文库下载 · 标作 2014 年的上机题',
    url: 'https://www.wenkuxiazai.com/doc/8kpsoeootm0caywnkttj.html',
    note: '公开预览节选。题号有跳号和重号，保留来源中的编号，不推断场次。',
  },
  e7: {
    name: '学海网 · 第 7 套第 1 页',
    url: 'https://doc.xuehai.net/b097bcdbad302aafdd8096283.html',
    note: '标题标为 2015.3 的备考资料。选取题意完整的条目，答案为本站推导。',
  },
  e7b: {
    name: '学海网 · 第 7 套第 2 页',
    url: 'https://doc.xuehai.net/b097bcdbad302aafdd8096283-2.html',
    note: '同一套题的后续预览。旧资料中的 ARM 语境按经典 A32 理解。',
  },
  e5: {
    name: '人人文库 · 第 5 套公开预览',
    url: 'https://www.renrendoc.com/paper/181177304.html',
    note: '2022 年 1 月 2 日上传。预览有识别错误，仅选可辨条目。答案为本站推导。部分网络可能限制访问。',
  },
  w23a: {
    name: '阿福课堂 · 选题 1–10',
    url: 'https://www.afuketang.com/4480',
    note: '2023 年 5 月刊载。保留原页题号，地名不作为地区独立命题的证据。',
  },
  w23b: {
    name: '阿福课堂 · 选题 31–40',
    url: 'https://www.afuketang.com/4486',
    note: '2023 年公开的 WPS 选择题选编，题面中有录入误差。',
  },
  w23c: {
    name: '阿福课堂 · 选题 51–70',
    url: 'https://www.afuketang.com/4498',
    note: '2023 年 5 月 31 日刊载，采用页面公开显示的部分。',
  },
  w24: {
    name: '计算机一二级全套视频 · 搜狐',
    url: 'https://www.sohu.com/a/791195029_121772016',
    note: '2024 年 7 月 6 日发布，含 20 道选择题。未说明在哪次考试使用，部分题与其他题源相近。',
  },
  note2: {
    name: 'ProcessOn · 2021 年 3 月第 2 套笔记',
    url: 'https://www.processon.com/view/6134adc55653bb2d6d28c03a',
    note: '按文字、表格和演示检索知识点。笔记仅作题型线索。',
  },
  note3: {
    name: 'ProcessOn · 2021 年 3 月第 3 套笔记',
    url: 'https://www.processon.com/view/61278a245653bb07190594f2',
    note: '作者整理的操作考点，未提供官方评分标准。',
  },
  recap22: {
    name: '大头博士先生 · 2022 年 9 月考后反馈',
    url: 'https://www.sina.cn/news/detail/4817221714970205.html',
    note: '只参考二级 WPS 段落。包含季度、分类汇总和放映设置。',
  },
  recap25m: {
    name: '环球网校 · 2025 年 3 月 29 日汇总',
    url: 'https://m.hqwx.com/news/2025-3/17432410414216.html',
    note: '按文字、表格和演示核对主题。报道场次与某题最早出现的时间是两个概念。',
  },
  recap25s: {
    name: '环球网校 · 2025 年 9 月 20 日表格回忆',
    url: 'https://www.hqwx.com/web_news/html/2025-9/17583470467473.html',
    note: '只采用文章开头明确标注 WPS 的快递场景，排除后面的 MS Office 内容。',
  },
  recap26s: {
    name: '环球青藤 · 2026 年 9 月 19 日下午场回忆',
    url: 'https://www.hqwx.com/ziliao/jsjdj/1452629.html',
    note: '采用公开简介中明确归入 WPS 的广州主题。下载区可能需要登录。',
  },
  recall26: {
    name: '无忧考吧 · 2026 年 9 月考后节选',
    url: 'https://www.yeyulingfeng.com/a/1163877.html',
    note: '据公开节选核对报销表及广州演示考点。跳过推广及软件安装内容。',
  },
  lecture: {
    name: '小太阳计算机二级 · 分题讲解目录',
    url: 'https://www.bilibili.com/video/BV1484y1c7pP/',
    note: '按模块和题号检索。年份来自讲者标注。第 4 组的月份在两份目录中不同，统一只标年。',
  },
  series: {
    name: '汪老师的个人课堂 · 14 组操作讲解',
    url: 'https://www.bilibili.com/video/BV1qmrfYgEer/',
    note: '选集按文字、表格、演示排列。分集号按核对时顺序标记，后续如有调整请按主题找。',
  },
  word8: {
    name: '小太阳计算机二级 · 书稿编辑',
    url: 'https://www.bilibili.com/video/BV1FG41117jq/',
    note: '标题标注 2023 年 9 月文字第 8 题。',
  },
  sheet12: {
    name: '小太阳计算机二级 · 院系年终考核',
    url: 'https://www.bilibili.com/video/BV1oTPvefEiL/',
    note: '标题标注 2024 年 9 月表格第 12 题。',
  },
} satisfies Record<string, Source>
export const manuals = {
  cases: {
    name: '2019 年备考笔记 · 键盘、定时器与串口',
    url: 'https://huaweicloud.csdn.net/6549f9e734bf9e25c799c991.html',
  },
  arm: {
    name: 'Arm · 条件码和条件执行',
    url: 'https://developer.arm.com/community/arm-community-blogs/b/architectures-and-processors-blog/posts/condition-codes-2-conditional-execution',
  },
  chip: {
    name: '三星 S3C2410 用户手册 · Keil 存档',
    url: 'https://www.keil.com/dd/docs/datashts/samsung/s3c2410_um.pdf',
  },
  os: {
    name: 'Micrium · µC/OS-II API',
    url: 'https://micrium.atlassian.net/wiki/spaces/osiidoc/pages/163887/C%2BOS-II%2BAPI%2BReference',
  },
  compiler: { name: 'GCC · 调试选项', url: 'https://gcc.gnu.org/onlinedocs/gcc/Debugging-Options.html' },
  word: { name: 'WPS 学堂 · 引用题注', url: 'https://www.wps.cn/learning/question/detail/id/1492.html' },
  sheet: { name: 'WPS 学堂 · COUNTIFS', url: 'https://www.wps.cn/learning/room/d/327451' },
  slides: {
    name: 'WPS · 修改幻灯片母版',
    url: 'https://www.wps.cn/article/ban-gong-ji-qiao-yan-shi-wen-gao-2026-waCbjwS9.html',
  },
}
export type SourceId = keyof typeof sources
export type Group = {
  subject: Subject
  title: string
  date: string
  year: number
  type: keyof typeof archiveTypes
  note: string
  refs: SourceId[]
}
export const groups: Record<number, Group> = {
  101: {
    subject: 'wps',
    title: '公共基础与 WPS 操作',
    date: '2025 年发布',
    year: 2025,
    type: 'official',
    note: '两份官方样题合读。单选按各自 PDF 编号，操作题提供 32 步对照讲解及独立练习素材。',
    refs: ['common', 'wps'],
  },
  102: {
    subject: 'embedded',
    title: '从处理器到矩阵键盘',
    date: '2025 年发布',
    year: 2025,
    type: 'official',
    note: '逐题对应官方 1–61 题。综合题按 20 空推导，标出传输开销和寄存器掩码的不同口径。',
    refs: ['embedded'],
  },
  103: {
    subject: 'embedded',
    title: '机械控制器与串口定时',
    date: '2015 年刊载',
    year: 2015,
    type: 'paper',
    note: '第三方标作历年真题的完整题页。只有综合题另标 2014 年，不能据此认定全卷年份。',
    refs: ['e15', 'e14case'],
  },
  104: {
    subject: 'wps',
    title: '文档、表格与放映技巧',
    date: '2023 年刊载',
    year: 2023,
    type: 'paper',
    note: '三份公开选择题选编。界面相关题按题源年代讲解，版本不同可按功能名称查找。',
    refs: ['w23a', 'w23b', 'w23c'],
  },
  105: {
    subject: 'wps',
    title: '公共基础与云办公',
    date: '2024 年刊载',
    year: 2024,
    type: 'paper',
    note: '从同一篇第三方题解逐题定位。题源中的应用功能可能随软件版本变化。',
    refs: ['w24'],
  },
  106: {
    subject: 'embedded',
    title: '交叉开发与系统启动',
    date: '资料标注 2014 年',
    year: 2014,
    type: 'paper',
    note: '精选可独立核验的旧版练习。ARM 的工作模式、指令集和交叉工具链分开讨论。',
    refs: ['e14'],
  },
  107: {
    subject: 'embedded',
    title: '数字媒体与经典 ARM',
    date: '资料标注 2015 年 3 月',
    year: 2015,
    type: 'paper',
    note: '第 7 套选读。保留来源页码与题号，跳过残缺或多解条目，答案按知识点独立推导。',
    refs: ['e7', 'e7b'],
  },
  108: {
    subject: 'embedded',
    title: '总线、内存与接口辨析',
    date: '2022 年上传',
    year: 2022,
    type: 'paper',
    note: '第 5 套预览选读。上传日期不代表考试日期。题源未提供可靠答案，按技术资料推导。',
    refs: ['e5'],
  },
  121: {
    subject: 'wps',
    title: '宣传册、论文与办公文档',
    date: '2021 年',
    year: 2021,
    type: 'lesson',
    note: '第 2–6 组主题。第 1 组与官方样题主题相同，合并到官方样题中。讲解目录对第 4 组月份标注不一致。',
    refs: ['note2', 'note3', 'lecture', 'series', 'recap25m'],
  },
  122: {
    subject: 'wps',
    title: '论文、季度汇总与指定放映',
    date: '2022 年 9 月',
    year: 2022,
    type: 'recall',
    note: '对应第 7 组。考后反馈仅说明考点，题干、数据与解法由本站重新设计。',
    refs: ['recap22', 'lecture', 'series', 'recap25m'],
  },
  123: {
    subject: 'wps',
    title: '书稿、访客登记与销售分析',
    date: '2023 年 9 月',
    year: 2023,
    type: 'lesson',
    note: '第 8–10 组操作场景。按讲解目录与后期考后汇总交叉定位，题目要求以练习页为准。',
    refs: ['lecture', 'series', 'word8', 'recap25m'],
  },
  124: {
    subject: 'wps',
    title: '植物图鉴、考核与校园宣讲',
    date: '2024 年 9 月',
    year: 2024,
    type: 'lesson',
    note: '第 11、12 组操作场景。每道提供可编辑素材、操作提示和验收方法。',
    refs: ['lecture', 'series', 'sheet12', 'recap25m'],
  },
  125: {
    subject: 'wps',
    title: '行业报告、员工信息与诗人介绍',
    date: '2025 年 3 月',
    year: 2025,
    type: 'lesson',
    note: '第 13 组主题。报告场景也出现在下一年的考生反馈中，只收录一次。',
    refs: ['lecture', 'series', 'recap26s'],
  },
  126: {
    subject: 'wps',
    title: '极光、快递费用与城市展示',
    date: '2025 年 9 月',
    year: 2025,
    type: 'recall',
    note: '第 14 组。快递费用来自考后回忆，其余两项按讲解目录整理。运价规则和人员数据为自编。',
    refs: ['recap25s', 'lecture', 'series'],
  },
  127: {
    subject: 'wps',
    title: '生产简报、服装销售与出行政策',
    date: '2026 年 3 月',
    year: 2026,
    type: 'lesson',
    note: '第 15 组。公开讲解可定位三个场景，未核实当场试题全文。',
    refs: ['lecture'],
  },
  128: {
    subject: 'wps',
    title: '报销编号与广州主题演示',
    date: '2026 年 9 月',
    year: 2026,
    type: 'recall',
    note: '仅收录有具体公开依据的两项。按题源节选和考后摘要整理，未补造当场文字题。',
    refs: ['recall26', 'recap26s'],
  },
}
export type Origin = {
  group: number
  source: SourceId
  locator: string
  focus: string
  page?: number
  part?: number
  set?: number
  // A source answer sheet is separate from the independent practice response.
  fields: Field[]
  reasoning: string
  caution?: string
  steps?: string[]
}
export type Linked = Question & { origin: Origin }
export function sourceURL(o: Origin) {
  const s: Source = sources[o.source]
  if (s.pdf && o.page) return s.pdf + '#page=' + o.page
  if (o.part && o.source === 'series') return s.url + '?p=' + o.part
  return s.url
}
export const sourceLabel = (o: Origin) =>
  [
    o.locator,
    o.source === 'e15' && o.locator.startsWith('填空')
      ? '第 ' + (Number(o.locator.split(' ')[1]) * 2 - 1) + '、' + Number(o.locator.split(' ')[1]) * 2 + ' 空'
      : '',
    o.page ? '第 ' + o.page + ' 页' : '',
    o.part ? 'P' + o.part : '',
  ]
    .filter(Boolean)
    .join(' · ')
export const evidence = (o: Origin): keyof typeof archiveTypes =>
  o.source === 'series' || o.source === 'lecture' ? 'lesson' : groups[o.group].type
export const originText = (o: Origin) =>
  [
    groups[o.group].date,
    o.focus,
    sourceLabel(o),
    sources[o.source].name,
    o.reasoning,
    o.caution,
    ...(o.steps ?? []),
  ]
    .filter(Boolean)
    .join(' ')
export const titleOf = (q: Question) =>
  q.origin
    ? groups[q.origin.group].date + ' · ' + q.origin.focus
    : (q.label ?? '模拟卷 ' + String(q.paper).padStart(2, '0'))
export const sheetsAnswer = (o: Origin) =>
  o.fields.map((x, i) => (o.fields.length > 1 ? '（' + (i + 1) + '）' : '') + x.answers[0]).join('　')
