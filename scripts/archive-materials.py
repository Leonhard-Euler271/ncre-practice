"""Rebuild all archive practice starters and worked spreadsheet formulas. No third-party question files."""

from io import BytesIO
from datetime import date
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from materials import (
    ROOT,
    DATE,
    STYLE,
    Document,
    Pt,
    Cm,
    RGBColor,
    qn,
    Workbook,
    Font,
    PatternFill,
    get_column_letter,
    Alignment,
    Presentation,
    Inches,
    PptPt,
    stamp,
    save_blob,
)
from openpyxl.utils.datetime import to_excel
from openpyxl.formula.translate import Translator

# A leading + is a blue subhead. Tables are lists of pipe-delimited rows.
words = [
    [
        "校园步行系统观察",
        "行走研究组　｜　课程短论文",
        "样本与方法",
        "+采样地点",
        "选择图书馆入口、北门广场与教学楼之间的三段步道。为便于比较，每次都从固定地面标识开始记录。",
        "+观察时段",
        "在工作日的早、中、晚各观察十五分钟。记录方向、流量和短暂停留，不记录个人身份。",
        "观察结果",
        "+通行变化",
        "中午离开教学楼的人流最集中，北门广场附近的经过人数变化相对平缓。遇雨时，廊下短暂停留的次数增加。",
        "+节点差异",
        "三段路中，图书馆入口的路径交叉最明显。相同人流量下，转弯处比直行区更容易出现短暂停顿。",
        "改进建议",
        "+导向调整",
        "在进入交叉口前给出连续导向，把分散的提示语统一成同一种书写方式。具体点位仍需通过试走确认。",
        "+复核方案",
        "调整后按相同地点和时段重复观察，把现场记录与上一轮逐项对照。保留原始计数表和说明，以便同伴检查。",
        "参考文献",
        "行走研究组．校园观察课程记录．第 1 册．",
    ],
    [
        "澄页办公套件",
        "澄页把分散的文稿、清单与展示材料整理到同一工作区。作者可以在大纲中找到重要段落，编辑可以对照协作记录检查修改，讲者可以将整理后的材料用于现场分享。团队也能在交接时保留每一版的整理说明，方便下次更新。文档交付前请先检查目录、图表标题以及输出文件。",
        "给小组的建议",
        "从一页简报开始，为它添加清晰的小标题和必要的表格。确定版本后再导出一份便于传阅的文件。",
        "版本对比",
        "版本\t适用对象\t提供内容",
        "轻量\t个人\t文字整理",
        "校园\t学习小组\t文稿和表格",
        "协同\t项目组\t文稿、表格与展示",
    ],
    [
        "城市雨声采样",
        "摘要",
        "本项目按时段整理了城市公共空间中的雨声观察笔记，并比较记录用词。附录保留四条田野记录，便于练习混合页面编排。",
        "研究方法",
        "以图书馆外廊、车站屋檐和林间步道为三个观察点。每次保持观察时长一致，先记录声音出现的次序，再用短句概括空间特征。",
        "每周汇总后由两人交叉核对记录中的地名和时间。为便于查阅，每个段落只保留一个观察主题。",
        "附录资料",
        "记录一　清晨，屋檐边缘落下的水滴打在长凳上，背景声较轻，近处的小声响容易被辨认。",
        "记录二　午后，广场行人较多。石板路上的雨声与脚步声交错，很难分成单一节奏。",
        "记录三　傍晚，步道两侧树叶滴水的时间不同，走过转弯处后声音明显变密。",
        "记录四　夜间，远处的车声逐渐减弱，廊柱上的短暂回声变得清晰。",
    ],
    [
        "牡丹观赏札记",
        "花形",
        "从花瓣的外缘向花心观察，可以看到舒展、叠合、内卷等不同形态。记录时先写下花朵的大致轮廓，再描述同一枝上不同花朵的差别。对于侧面观察不清的部分，可在草图上留出备注位置。",
        "花色",
        "清晨与傍晚的光线会影响同一朵花的明暗。观察小组分别写下主色与边缘的色调，把现场光线情况作为补充，方便整理散步路线中的见闻。",
        "观赏记录",
        ["地点|主色|备注", "东园|浅粉|路边花坛", "南坪|白|树荫旁", "西园|玫红|亭前"],
    ],
    [
        "澄页资料中心",
        "澄字〔练习〕第 05 号",
        "有关办公软件使用情况的通知",
        "各学习小组：",
        "核对本组现有的办公软件清单并登记版本。",
        "将需要统一处理的问题写入反馈表，由组长确认。",
        "按照课程安排提交清单，存档时保留原有的文件名。",
        "澄页资料中心",
        "2025 年 4 月 8 日",
    ],
    [
        "房屋租赁合同　｜　排版样张",
        "【甲方】与【乙方】共同留存这份文字排版样张。以下内容仅作格式练习。",
        "房间记录",
        "【甲方】提供房间示意图，双方在图上标出讨论过的位置。",
        "物品清单",
        "【乙方】将练习物品按名称编入清单，双方对照清单核验。",
        "附页",
        "【甲方】和【乙方】各在练习册中保留一页记录。",
        "签署栏",
        "【甲方】\t【乙方】",
        "签名\t签名",
        "日期\t日期",
    ],
    [
        "沿河步道流量调查",
        "工作日调查",
        "同一时段记录进入步道的访客，结果见〔入口表〕。",
        ["时段|东入口|西入口", "上午|32|19", "下午|46|28"],
        "周末调查",
        "整理两个出口的记录，分时段情况见〔出口表〕。",
        ["时段|东出口|西出口", "上午|45|51", "下午|60|44"],
        "表目录",
        "",
    ],
    [
        "城市导视",
        "方向与距离",
        "识别方向",
        "路標需要放在路口前方。读者通常一边移动一边观察，能够用于辨认信息的时间和视距有关。",
        "阅读距离",
        "本文将路標内容按用途分组。近处可读较长的说明，远处优先保留方向和地点名称。",
        "符号说明",
        ["符号|含义|示例", "圆形|位置|当前位置", "箭头|方向|向右", "方形|设施|服务台"],
    ],
    [
        "居民办事指南",
        "先看开放时段　　再查联系窗口",
        "办事流程",
        "查看目录",
        "选择窗口",
        "准备表单",
        "领取回执",
        "开放时段",
        "东区服务点　周一至周四上午开放，提供登记和查阅。",
        "西区服务点　周二至周五上午开放，受理资料补充。",
        "南区服务点　周一、周三下午开放，受理活动预约。",
        "北区服务点　周五下午开放，可查询进度。",
        "联系窗口",
        "咨询台在一楼大厅东侧。",
        "提示　此页文字与时间均为排版样例。",
    ],
    [
        "纸间社团章程样张",
        "总则",
        "+名称",
        "读者小组取名纸间社团，简称纸间。",
        "+适用范围",
        "本样张供小组讨论和课程排版使用。",
        "成员活动",
        "+交流日",
        "每月在阅览室举行一次主题交流。",
        "+资料归档",
        "活动记录由值日同学按月份索引。样张用途见〔范围〕。",
    ],
    [
        "校园木本植物观察册",
        "银杏  Ginkgo biloba",
        "扇形的叶片和长叶柄很醒目。教学楼北面的两株银杏旁设有观察点。",
        "雪松  Cedrus deodara",
        "枝叶层叠，树冠的外缘能看到下垂的枝梢。观察点在风雨长廊尽头。",
        "玉兰  Magnolia denudata",
        "春天花朵在枝头十分显眼。靠近花园围栏的一株适合从小路上观察。",
        ["名称|地点|序号", "银杏|教学楼|3", "雪松|长廊|1", "玉兰|花园|2"],
    ],
    [
        "桥梁素描",
        "东段记录",
        "东段的桥面保留了旧石板，桥面两侧有连续的浅色栏杆。",
        "记录甲",
        ["位置|宽度样例", "起点|6", "中点|7"],
        "西段记录",
        "西段桥面可以看到成排的灯影，桥面与步道衔接处有一小段坡道。",
        "记录乙",
        ["位置|宽度样例", "中点|7", "终点|8"],
        "表格索引",
        "",
    ],
    [
        "信息服务年度报告",
        "概览",
        "本练习采用虚构的信息服务统计，窗口受理结构见〔详表〕。每个服务点独立登记，不记录个人信息。",
        "分项对比",
        [
            "服务点|一季度|二季度|三季度|四季度|回访|备注",
            "东部|124|131|109|155|90|增设窗口",
            "南部|155|167|190|176|178|新增时段",
            "西部|115|134|152|143|122|分时办理",
        ],
        "后续安排",
        "下阶段按站点归档服务资料。汇总各组的课程观察，在表格下方附上对统计口径的解释。",
    ],
    [
        "极光观察笔记",
        "观察时段",
        "记录者把常见极光活动集中出现的环状区域称为极光带。整理时应同时记下地点与观测时间，以方便区分不同日期的记录。",
        "夜空背景越暗，微弱的颜色越容易辨认。不同环境中的光线会影响对颜色和轮廓的判断。",
        "记录方式",
        "先画出地平线，再标注光带在天空中的相对位置。把目视的颜色和相机记录的效果分开描述。",
        "完成草稿后，为每张记录卡片添加拍摄方向、时间和说明文字，保留整理前的原始条目。",
        "名词卡",
        "极光带　常见极光活动集中的区域。",
        "回到定义",
    ],
    [
        "工作简报",
        "第 15 期　｜　2026 年 3 月",
        "本期摘要",
        "综合办公室按日期整理各小组交来的作品清单。本期安排三个部门分别展示安全生产主题的课程海报。所有信息为排版练习样例。",
        "记录清单",
        ["日期|部门|作品数", "2026-03-16|制作组|12", "2026-03-02|展示组|8", "2026-03-09|资料组|17"],
    ],
]


def word_seed(items):
    doc = Document()
    stamp(doc, "文稿样张")
    for section in doc.sections:
        section.page_width, section.page_height = Cm(21), Cm(29.7)
        section.left_margin, section.right_margin = Cm(2.45), Cm(2.45)
        section.top_margin, section.bottom_margin = Cm(2.25), Cm(2.25)
    style = doc.styles["Normal"]
    style.font.name = STYLE
    style.font.size = Pt(11)
    style.font.color.rgb = RGBColor.from_string("25354E")
    style.element.rPr.rFonts.set(qn("w:eastAsia"), STYLE)
    style.paragraph_format.space_after = Pt(7)
    style.paragraph_format.line_spacing = 1.35
    for i, line in enumerate(items):
        if isinstance(line, list):
            table = doc.add_table(rows=len(line), cols=len(line[0].split("|")))
            table.style = "Table Grid"
            for row, s in zip(table.rows, line):
                assert len(s.split("|")) == len(row.cells)
                for cell, value in zip(row.cells, s.split("|")):
                    cell.text = value
            continue
        para = doc.add_paragraph()
        r = para.add_run(line.lstrip("+"))
        if i == 0:
            r.font.size = Pt(17)
            r.font.color.rgb = RGBColor.from_string("18355C")
            r.bold = True
            para.paragraph_format.space_after = Pt(15)
        elif line.startswith("+"):
            r.font.color.rgb = RGBColor.from_string("14579B")
            r.bold = True
    return doc


from decimal import Decimal, ROUND_HALF_UP
from math import ceil
from calendar import monthrange


def rnd(v, n=2):
    return float(Decimal(str(v)).quantize(Decimal("1").scaleb(-n), rounding=ROUND_HALF_UP))


def dt(s):
    return date.fromisoformat(s)


names = "陈星 梁雨 周平 陈星 张航 舒言 林遥 余音".split()
codes = [f"A{x:02d}" for x in range(1, 9)]


def lookup(table, index=1):
    return [["工号", "绩效" if index == 1 else "奖励"]] + [
        [codes[j], table[j]] for j in (5, 2, 6, 0, 1, 4, 7, 3)
    ]


def pack_table(headers, data, answer, compute, params=None, formats=None):
    assert len(data) == 8 and len(answer) >= 2
    cols = headers.split()
    rows = [cols]
    cache = {}
    for j, src in enumerate(data):
        result = compute(*src)
        assert len(result) == len(answer)
        dest = iter(src)
        computed = dict(zip(answer, result))
        row = []
        for k in range(len(cols)):
            char = get_column_letter(k + 1)
            if char in computed:
                ref = char + str(j + 2)
                value = computed[char]
                cache[ref] = int(to_excel(value)) if isinstance(value, date) else value
                row.append(Translator("=" + answer[char], origin=char + "2").translate_formula(ref))
            else:
                row.append(next(dest))
        assert not list(dest)
        rows.append(row)
    return (rows, params, cache, formats or {})


def sheet_sets():
    perf = [92, 81, 88, 79, 83, 90, 98, 81]
    start = dt("2025-12-31")
    params = lookup(perf)
    params[0] += [None, "统计日"]
    params[1] += [None, start]
    yield pack_table(
        "工号 姓名 部门 入职日 工龄 绩效 状态",
        list(
            zip(
                codes,
                names,
                ["研发", "销售", "销售", "后勤"] * 2,
                [
                    dt(x)
                    for x in "2021-09-01 2020-12-31 2025-01-02 2019-02-20 2023-07-01 2024-09-02 2018-01-01 2022-12-30".split()
                ],
                [None] * 8,
            )
        ),
        {"E": 'DATEDIF(D2,参数!$D$2,"Y")', "F": "VLOOKUP(A2,参数!$A$2:$B$9,2,0)"},
        lambda code, name, dept, d, status: (
            start.year - d.year - ((start.month, start.day) < (d.month, d.day)),
            perf[codes.index(code)],
        ),
        params,
    )
    yield pack_table(
        "门店 机型 单价 数量 原价金额 实收",
        list(
            zip(
                ["东店", "西店", "东店", "北店", "西店", "北店", "南店", "南店"],
                ["晴川", "长风", "长风", "晴川", "晴川", "谷雨", "长风", "谷雨"],
                [2500, 2000, 2000, 2500, 2500, 1580, 2000, 1580],
                [8, 5, 4, 7, 10, 3, 9, 8],
            )
        ),
        {"E": "C2*D2", "F": "ROUND(E2*IF(E2>=20000,0.9,IF(E2>=10000,0.95,1)),2)"},
        lambda city, typ, c, d: (
            c * d,
            rnd(c * d * (0.9 if c * d >= 20000 else 0.95 if c * d >= 10000 else 1)),
        ),
        formats={"E": "0.00", "F": "0.00"},
    )
    benefits = [800, 600, 550, 750, 665, 380, 800, 590]

    def payroll(code, _, base, sub):
        e = benefits[codes.index(code)]
        f = e + base + sub
        return e, f, f - (300 if f >= 6000 else 150)

    yield pack_table(
        "工号 姓名 基础 补贴 奖励 应发 实发",
        list(
            zip(
                codes,
                ["凌秋", "江岚", "尚琪", "李明", "林思", "沈墨", "冉青", "唐辰"],
                [5200, 5000, 4500, 6100, 5900, 4750, 5100, 5300],
                [300, 400, 200, 400, 350, 120, 180, 370],
            )
        ),
        {"E": "VLOOKUP(A2,参数!$A$2:$B$9,2,0)", "F": "SUM(C2:E2)", "G": "F2-IF(F2>=6000,300,150)"},
        payroll,
        lookup(benefits, 2),
    )
    scores = list(
        zip(
            codes,
            [90, 88, 92, 69, 65, 55, 85, 62],
            [95, 95, 87, 73, 59, 57, 78, 92],
            [85, 87, 90, 81, 55, 50, 80, 68],
        )
    )
    totals = [sum(t[1:]) for t in scores]
    yield pack_table(
        "学号 语文 数学 外语 总分 均分 名次",
        scores,
        {"E": "SUM(B2:D2)", "F": "ROUND(AVERAGE(B2:D2),1)", "G": "RANK(E2,$E$2:$E$9,0)"},
        lambda _, *sc: (sum(sc), rnd(sum(sc) / 3, 1), sorted(totals, reverse=True).index(sum(sc)) + 1),
        formats={"F": "0.0"},
    )
    yield pack_table(
        "学号 科别 语文 数学 外语 文综 理综 综合分 总分",
        list(
            zip(
                codes,
                ["文", "理"] * 4,
                [120, 112, 116, 99, 102, 123, 115, 109],
                [125, 136, 131, 111, 125, 127, 128, 115],
                [120, 122, 107, 123, 111, 127, 91, 126],
                [235, None, 213, None, 229, None, 196, None],
                [None, 250, None, 245, None, 225, None, 263],
            )
        ),
        {"H": 'IF(B2="文",F2,G2)', "I": "SUM(C2:E2)+H2"},
        lambda _, b, c, d, e, f, g: (f if b == "文" else g, c + d + e + (f if b == "文" else g)),
    )
    yield pack_table(
        "货号 期初 入库 出库 结余 警戒数 状态",
        list(
            zip(
                codes,
                [18, 12, 23, 12, 6, 22, 13, 30],
                [2, 4, 15, 3, 2, 12, 10, 4],
                [10, 12, 12, 5, 6, 11, 20, 17],
                [10, 5, 15, 6, 5, 8, 3, 19],
            )
        ),
        {"E": "B2+C2-D2", "G": 'IF(E2<F2,"补货","正常")'},
        lambda _, b, c, d, f: (b + c - d, "补货" if b + c - d < f else "正常"),
    )
    yield pack_table(
        "日期 记录号 数量 单价 季度 金额",
        list(
            zip(
                [dt("2025-" + x) for x in "03-31 04-01 07-01 01-05 10-11 06-30 09-30 12-16".split()],
                codes,
                [100, 55, 86, 115, 97, 34, 147, 220],
                [10, 11.05, 9.15, 10.5, 9.8, 8.35, 10.25, 11.8],
            )
        ),
        {"E": '"Q"&ROUNDUP(MONTH(A2)/3,0)', "F": "ROUND(C2*D2,2)"},
        lambda d, _, count, p: (f"Q{ceil(d.month/3)}", rnd(count * p)),
        formats={"F": "0.00"},
    )
    yield pack_table(
        "学号 第一题 第二题 第三题 第四题 总分 达标题数",
        list(
            zip(
                codes,
                [8, 9, 7, 6, 10, 5, 8, 4],
                [10, 7, 6, 5, 8, 6, 9, 3],
                [5, 9, 6, 7, 8, 9, 0, 9],
                [7, 10, 8, 6, 10, 5, 0, 7],
            )
        ),
        {"F": "SUM(B2:E2)", "G": 'COUNTIF(B2:E2,">=8")'},
        lambda _, *s: (sum(s), sum(v >= 8 for v in s)),
    )
    visitors = ["许舟", "陆欢", "雅宁", "许舟", "钟岳", "秦江", "许舟", "雅宁"]
    yield pack_table(
        "访客 来访日 到达 离开 停留分钟 到访次数",
        [
            (v, date(2026, 9, j + 1), a / 1440, b / 1440)
            for j, (v, a, b) in enumerate(
                zip(
                    visitors,
                    [1420, 480, 630, 760, 525, 1080, 670, 1430],
                    [15, 570, 730, 845, 706, 1205, 700, 19],
                )
            )
        ],
        {"E": "ROUND(MOD(D2-C2,1)*1440,0)", "F": "COUNTIF($A$2:$A$9,A2)"},
        lambda v, d, a, b: (round((b - a) % 1 * 1440), visitors.count(v)),
        formats={"C": "hh:mm", "D": "hh:mm"},
    )
    yield pack_table(
        "区域 第一季 第二季 第三季 第四季 年销售额 增长率",
        list(
            zip(
                "东区 南区 西区 北区 东南 西南 西北 东北".split(),
                [100, 0, 234, 377, 410, 259, 380, 210],
                [130, 125, 230, 368, 420, 266, 340, 230],
                [125, 165, 236, 356, 450, 256, 330, 220],
                [150, 190, 275, 348, 475, 259, 356, 200],
            )
        ),
        {"F": "SUM(B2:E2)", "G": 'IF(B2=0,"无基数",E2/B2-1)'},
        lambda _, b, c, d, e: (b + c + d + e, e / b - 1 if b else "无基数"),
        formats={"G": "0.0%"},
    )
    cost = {"签字笔": 1.5, "笔记本": 4.5, "夹子": 0.8, "便签": 2.6}
    yield pack_table(
        "部门 文具 数量 单价 费用",
        list(
            zip(
                ["综合", "财务", "业务", "综合", "财务", "综合", "业务", "业务"],
                ["笔记本", "便签", "签字笔", "夹子", "签字笔", "便签", "笔记本", "夹子"],
                [6, 5, 12, 16, 10, 6, 7, 22],
            )
        ),
        {"D": "VLOOKUP(B2,参数!$A$2:$B$5,2,0)", "E": "ROUND(C2*D2,2)"},
        lambda _, v, n: (cost[v], rnd(n * cost[v])),
        [["文具", "单价"], *cost.items()],
        formats={"D": "0.00", "E": "0.00"},
    )

    def weighted(_a, _b, c, d, e):
        f = rnd((5 * c + 3 * d + 2 * e) / 10, 1)
        return f, "优秀" if f >= 90 else "良好" if f >= 75 else "合格"

    yield pack_table(
        "院系 教师 教学 科研 服务 最终分 等级",
        list(
            zip(
                ["经济", "管理", "经济", "信息"] * 2,
                ["姚文", "叶雪", "苏雁", "姜靖", "何峥", "夏岩", "解安", "秦朔"],
                [96, 75, 70, 88, 79, 93, 68, 90],
                [80, 75, 72, 77, 82, 94, 75, 88],
                [90, 75, 69, 80, 91, 95, 78, 92],
            )
        ),
        {
            "F": "ROUND(SUMPRODUCT(C2:E2,参数!$B$2:$D$2),1)",
            "G": 'IF(F2>=90,"优秀",IF(F2>=75,"良好","合格"))',
        },
        weighted,
        [["项目", "教学", "科研", "服务"], ["权重", 0.5, 0.3, 0.2]],
        {"F": "0.0"},
    )

    def clean(a, b, d):
        y, m = divmod(d.month + 1, 12)
        return b.strip(), f"NC{a:03d}", date(d.year + y, m + 1, monthrange(d.year + y, m + 1)[1])

    yield pack_table(
        "流水号 姓名 入职日 规范姓名 规范编号 目标月末",
        list(
            zip(
                [7, 19, 4, 19, 122, 36, 61, 8],
                ["  李安 ", " 陈易", "乔君  ", "  马新", " 李弦  ", "尹月 ", " 朱洋  ", "向东 "],
                [
                    dt(d)
                    for d in "2025-12-31 2026-01-15 2025-09-01 2025-11-30 2025-06-20 2025-07-02 2025-09-22 2026-02-12".split()
                ],
            )
        ),
        {"D": "TRIM(B2)", "E": '"NC"&TEXT(A2,"000")', "F": "EOMONTH(C2,2)"},
        clean,
        formats={"F": "yyyy-mm-dd"},
    )
    rate = {"一区": 6, "二区": 8, "三区": 10}
    yield pack_table(
        "姓 名 分区 重量 收件人 首重费 总运费",
        list(
            zip(
                list("张米许刘李金沈郭"),
                ["雨杭", "小夏", "方", "文", "宁", "晴", "依依", "远"],
                ["一区"] * 4 + ["二区", "三区", "三区", "二区"],
                [0.8, 1, 1.01, 2.01, 3, 1.4, 0.4, 4.12],
            )
        ),
        {"E": "A2&B2", "F": "VLOOKUP(C2,参数!$A$2:$B$4,2,0)", "G": "F2+MAX(0,ROUNDUP(D2-1,0))*2"},
        lambda a, b, c, d: (a + b, rate[c], rate[c] + max(0, ceil(d - 1)) * 2),
        [["分区", "首重费"], *rate.items()],
        {"D": "0.00", "F": "0.00", "G": "0.00"},
    )
    outfits = list(
        zip(
            ["武汉", "宜昌", "襄阳", "十堰"] * 2,
            ["衬衫"] * 4 + ["长裤"] * 4,
            [1200, 830, 1160, 1045, 800, 765, 920, 690],
            [1300, 925, 1350, 975, 770, 834, 845, 810],
            [1100, 790, 870, 930, 830, 830, 920, 840],
        )
    )
    yield pack_table(
        "城市 款式 7月 8月 9月 季度额 城市合计",
        outfits,
        {"F": "SUM(C2:E2)", "G": "SUMIF($A$2:$A$9,A2,$F$2:$F$9)"},
        lambda a, _, *s: (sum(s), sum(sum(t[2:]) for t in outfits if t[0] == a)),
        formats={"G": "#,##0"},
    )
    yield pack_table(
        "编号 姓名 出发日 返回日 交通费 天数 总计",
        [
            (j + 1, n, date(2023, 3, a), date(2023, 3, b), cost)
            for j, (n, a, b, cost) in enumerate(
                zip(
                    names,
                    [6, 12, 15, 20, 5, 12, 18, 26],
                    [8, 12, 17, 23, 8, 15, 21, 30],
                    [320, 94, 275, 640, 225, 415, 185, 525],
                )
            )
        ],
        {"F": "D2-C2+1", "G": "E2+F2*参数!$B$2"},
        lambda a, b, c, d, e: ((d - c).days + 1, e + ((d - c).days + 1) * 80),
        [["类别", "日标准"], ["出差补贴", 80]],
        {"A": '"CL-2023-"000'},
    )


def workbook_seed(no, data, worked):
    rows, params, cache, formats = data
    book = Workbook()
    book.properties.creator = book.properties.lastModifiedBy = "NCRE Practice"
    book.properties.title = f"WPS 表格 {no:02d}"
    book.properties.created = book.properties.modified = DATE.replace(tzinfo=None)
    book.active.title = "明细"
    for name, grid in [("明细", rows), ("参数", params)]:
        if grid is None:
            continue
        ws = book.active if name == "明细" else book.create_sheet(name)
        accent = "285D91" if name == "明细" else "187362"
        for rowno, row in enumerate(grid, 1):
            ws.row_dimensions[rowno].height = 30 if rowno == 1 else 24
            for colno, val in enumerate(row, 1):
                formula = isinstance(val, str) and val.startswith("=")
                cell = ws.cell(row=rowno, column=colno, value=val if worked or not formula else None)
                char = get_column_letter(colno)
                ws.column_dimensions[char].width = 17 if no != 5 else 14
                cell.font = Font(
                    name=STYLE,
                    size=11 if rowno == 1 else 10,
                    bold=rowno == 1,
                    color="FFFFFF" if rowno == 1 else ("1350A8" if formula else "203B53"),
                )
                cell.fill = PatternFill(
                    "solid",
                    fgColor=(
                        accent
                        if rowno == 1
                        else ("E8F1FF" if formula else "F1F7F7" if rowno % 2 == 0 else "FFFFFF")
                    ),
                )
                cell.alignment = Alignment(horizontal="center", vertical="center")
                if rowno == 1:
                    continue
                if isinstance(val, date):
                    cell.number_format = "yyyy/mm/dd"
                if name == "明细" and char in formats and (worked or char in ["C", "D"] and no == 9):
                    cell.number_format = formats[char]
    return book


def write_member(bundle, name, data):
    z = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    z.compress_type = ZIP_DEFLATED
    bundle.writestr(z, data)


def add(bundle, name, file, cache=None):
    dst = BytesIO()
    save_blob(file, dst, cache)
    write_member(bundle, name, dst.getvalue())


# Each line begins with the slide title and contains individual paragraphs.
decks = [
    """今天吃多少|光盘行动 · 校园餐桌小讲堂
目录|按需选择|合理分量|同行提醒|记录变化
按需选择|从今天的一餐开始
点餐之前|看清分量|判断需要|适量选择
合理分量|小份也可以丰富
搭配计划|主食分量|菜品组合|按需增加
同行提醒|让选择更简单
同桌约定|先问人数|再定菜品|一起分享
记录变化|从一件小事开始
一周回顾|做了什么|看到什么|接下来尝试什么""",
    """一片海的日常|世界海洋日 · 主题课堂
今天的路线|认识海洋|观察海岸|记录变化
三种风景|海湾|潮间带|海岛
海岸观察|记录天气|倾听潮声|绘制小图
行动三步|观察|整理|分享
一起讲述|发布班级作品|交流不同发现|下次再见""",
    """新兴产业观察|数据阅读与课堂展示
研究提纲|观察样本|年度趋势|讨论问题
样本范围|产品展示|服务项目|小组访谈
三年样例|2023　18|2024　24|2025　31
讨论方向|比较变化|讨论原因|记录分歧
课堂总结|核对数据|完善图表|提出问题""",
    """成语小讲堂|从十个成语开始
成语目录|一目了然|水滴石穿|温故知新|胸有成竹|日积月累|恍然大悟|井然有序|举一反三|专心致志|百花齐放
一目了然|一眼就能看清楚。|示例　这幅图让路线一目了然。
水滴石穿|坚持可以积累成效。|示例　每天一页，水滴石穿。
温故知新|从复习旧知中获得新的理解。|示例　重看课堂笔记可以温故知新。
胸有成竹|做事前已有成熟的考虑。|示例　上台之前，讲者胸有成竹。
日积月累|长时间一点点积累。|示例　日积月累，记录已有一册。
恍然大悟|一下子明白过来。|示例　听完提示，大家恍然大悟。
井然有序|条理清楚，秩序良好。|示例　图书排列得井然有序。
举一反三|从一件事推知其他相似的事。|示例　换组数据来试试举一反三。
专心致志|全心投入某件事情。|示例　她正专心致志地整理书稿。
百花齐放|许多花一同开放。|示例　春日的校园里百花齐放。""",
    """校园宣传周|学生社团 · 防护主题活动
活动安排|认识活动|参与体验|交流感受
活动环节|主题海报|现场讲述|小组展示
同学提问|哪一张海报最清楚|哪一段文字最容易理解|你愿意补充什么
作品画廊|个人作品|小组作品|班级作品
活动小结|整理现场|保存作品|记录想法""",
    """纸上纹样设计赛|发现中纹之美
作品目录|作品一|作品二|作品三
作品一|名称　相遇|主色　天蓝|灵感　方格
作品二|名称　池塘|主色　浅绿|灵感　涟漪
作品三|名称　晚霞|主色　橙红|灵感　云层
评选环节|作品讲解|交流记录|结果整理
谢谢参与|保留源文件|上传作品|展览见""",
    """理财有道说课|教学演示 · 结构练习
本课安排|学习目标|课堂活动|回顾讨论
观察清单|认识项目|区分单位|核对合计
分组活动|编号卡片|分配角色|记录讨论
展示环节|小组一|小组二|小组三
复述三步|先记录|再分类|后复核
课堂结束|回顾问题|收集反馈|整理板书""",
    """中华世纪坛导览|课堂路线 · 演示练习
参观顺序|入口|展厅|广场
入口|识读导览图|观察外形|记录入口方向
展厅|查看展签|观察作品|写下感受
广场|寻找集合点|整理路线|小组交流
导览结束|保留记录|分享观察|回顾路线""",
    """青禾年会|向每一位伙伴致意
议程|开场|回顾|寄语
一月的开始|整理资料|确定主题|成立小组
夏天的现场|记录问题|第一次展示|作品打磨
冬日的小结|交付成果|保存记录|小组分享
新年寄语|讲述一件小事|送出一份感谢|写下一个计划
相约明年|谢谢参与|期待再会|明年见""",
    """简木工作室|团队与服务介绍
认识简木|团队|项目|作品
三类服务|出版|活动|设计
本期服务占比|出版　45%|活动　35%|设计　20%
项目流程|初次访谈|设计草案|成果核验
谢谢关注|返回服务列表|查看作品样张|交流合作""",
    """防溺水主题班会|校园宣传 · 海报交流
课堂安排|提问|展示|回顾
三个问题|今天的主题是什么|海报中最醒目的字是什么|最想分享哪一幅画
分组准备|选择作品|安排讲者|准备说明
作品展示|第一组|第二组|第三组
班会回顾|收好作品|记录问题|感谢参与""",
    """颐和园漫游|图形导览练习
路线索引|长廊　·　昆明湖　·　万寿山
长廊|沿廊行走|留意彩绘|对照图案
昆明湖|观察湖岸|描画远景|记录桥影
万寿山|寻找层次|辨认建筑轮廓|整理游记
行程结束|回看路线|交流感想|展示手绘地图""",
    """走近苏轼|语文课堂 · 人物小传
阶段索引|求学|出仕|晚年
求学|家乡与家庭|阅读与写作|早期经历
出仕|初入仕途|地方任职|诗文创作
晚年|生活足迹|文学交往|作品回顾
课堂小结|回顾时间线|整理笔记|提出问题""",
    """北京两条线|城市观察 · 课堂展示
选择路线|中轴|街巷|两条路线共享结尾
中轴 · 街景|辨认方向|寻找地标|记录轮廓
街巷 · 门楼|观察门额|描画屋檐|拍照记录
中轴 · 建筑|尺度与比例|远近变化|左右呼应
街巷 · 小店|店铺招牌|街角转弯|行人视线
回望北京|画出路线|选出照片|写下描述""",
    """城市出行课程解读|出租车主题展示
展示纲要|背景|课堂材料|提问
阅读材料|找出关键词|标注适用范围|区分标题和正文
环节与时长|导入　2 分钟|讲述　5 分钟|交流　3 分钟
问题讨论|哪些表述需要补充|怎样优化表格|如何控制时间
课程小结|回顾安排|整理问题|谢谢观看""",
    """广州文化漫游|城市阅读 · 文化导览
行程目录|导读|街区|收束
导读|从街道读懂一座城
越秀|城市轮廓|树影与步道|公园一角
西关|街区纹理|门窗细节|步行路线
骑楼|连续廊道|柱子间距|店面招牌
珠江|沿岸风景|白天与夜晚|桥梁剪影
沙面|林荫小道|建筑细节|光影记录
永庆坊|街巷转角|小店与展馆|立面观察
北京路|街道与行人|不同时间的街景|阅读城市
荔枝湾|水边树木|长廊与小桥|沿途记录
粤语|听见街区|记录地名|课堂交流
粤剧|舞台色彩|人物造型|演出空间
广彩|纹饰与器形|对比用色|手绘记录
广绣|针脚与光泽|作品题材|局部观察
早茶|茶楼布置|点心名称|餐桌故事
花市|花卉色彩|路口牌楼|节日气氛
城市天际线|远景|近景|轮廓变化
街巷地图|标注地点|连接路线|补充图例
观察札记|记录日期|整理照片|课堂分享
收束|带着问题再出发""",
]


def deck_seed(n, spec):
    slides = [s.split("|") for s in spec.splitlines()]
    assert len(slides) == [10, 6, 6, 12, 6, 7, 7, 6, 7, 6, 6, 6, 6, 7, 6, 21][n - 1]
    deck = Presentation()
    deck.slide_width = Inches(13 + 1 / 3)
    deck.slide_height = Inches(7.5)
    stamp(deck, slides[0][0])
    for i, (head, *content) in enumerate(slides):
        cover = i == 0
        slide = deck.slides.add_slide(deck.slide_layouts[0 if cover else 1])
        title = slide.shapes.title
        title.left = Inches(0.94)
        title.width = Inches(11.3)
        title.top = Inches(2.0 if cover else 0.45)
        title.height = Inches(1.4 if cover else 1.0)
        title.text = head
        body = slide.placeholders[1]
        body.left = Inches(1.0)
        body.width = Inches(11.25)
        body.top = Inches(3.6 if cover else 1.8)
        body.height = Inches(1.3 if cover else 5.05)
        body.text_frame.clear()
        for j, line in enumerate(content):
            p = body.text_frame.add_paragraph() if j else body.text_frame.paragraphs[0]
            p.text = line
            p.level = 0
            if len(content) > 5:
                p.font.size = PptPt(17)
                p.space_after = PptPt(3)
                p.space_before = PptPt(0)
            elif n not in (5, 11):
                p.font.size = PptPt(23 if cover else 24)
                p.space_after = PptPt(13)
    return deck


if __name__ == "__main__":
    tables = list(sheet_sets())
    assert (len(words), len(tables), len(decks)) == (15, 16, 16)
    target = ROOT / "materials" / "archive.zip"
    with ZipFile(target, "w") as out:
        for n, items in enumerate(words, 1):
            add(out, f"{n:02}/start.docx", word_seed(items))
        for n, data in enumerate(tables, 1):
            add(out, f"{n:02}/start.xlsx", workbook_seed(n, data, False))
            add(out, f"{n:02}/example.xlsx", workbook_seed(n, data, True), data[2])
        for n, spec in enumerate(decks, 1):
            add(out, f"{n:02}/start.pptx", deck_seed(n, spec))
    print("47 practice files, 16 formula guides,", sum(len(d[2]) for d in tables), "checked formula cells")
