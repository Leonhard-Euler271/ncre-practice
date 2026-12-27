import argparse
import base64
import collections
import io
import json
import re
import struct
import unicodedata
import zipfile
from pathlib import Path
import olefile
import pymupdf as pdf
from PIL import Image, ImageChops


def read_legacy(path):
    with olefile.OleFileIO(path) as ole:
        wd = ole.openstream("WordDocument").read()
        tbl = ole.openstream("1Table" if wd[11] & 2 else "0Table").read()
        fc, l = struct.unpack_from("<II", wd, 418)
        clx = tbl[fc : fc + l]
        while clx and clx[0] == 1:
            clx = clx[3 + struct.unpack_from("<H", clx, 1)[0] :]
        assert clx[0] == 2 and len(clx) == 5 + struct.unpack_from("<I", clx, 1)[0]
        n = (len(clx) - 9) // 12
        cp = struct.unpack_from("<%di" % (n + 1), clx, 5)
        out = ""
        for i in range(n):
            raw = struct.unpack_from("<I", clx, 9 + 4 * n + 8 * i + 2)[0]
            loc = raw & 0x3FFFFFFF
            size = cp[i + 1] - cp[i]
            if raw & 0x40000000:
                out += wd[loc // 2 : loc // 2 + size].decode("cp1252", "replace")
            else:
                out += wd[loc : loc + size * 2].decode("utf-16-le", "replace")
        return out[: struct.unpack_from("<I", wd, 76)[0]].replace("\r", "\n")


def flat(text):
    """Join Chinese text broken over lines, preserving identifier and option boundaries."""
    s = re.sub(r"[\r\t\n\f\v ]+", " ", text.replace("\u00ad", "").replace("\u00a0", " ")).strip()
    return re.sub(r"(?<=[\u3400-\u9fff。，、（）“”：；]) +(?=[\u3400-\u9fff。，、（）“”：；])", "", s)


def norm(text):
    return re.sub(
        r"\s+", "", unicodedata.normalize("NFKC", text).translate(str.maketrans("“”‘’。", "\"\"''."))
    )


def same(q):
    return (q["subject"], q["kind"], norm(q["stem"]), *sorted(norm(v) for v in q.get("options", [])))


def art(doc, p, rect, *, embedded=False):
    if embedded:
        # Some diagrams have padding that extends into the next column. A rendered crop of
        # their bounding box also includes the text (and answers) from that column.
        xref = next(im["xref"] for im in doc[p].get_image_info(xrefs=True) if im["bbox"] == rect)
        if not xref:
            raise ValueError(f"第 {p+1} 页的示意图不可读取。")
        with Image.open(io.BytesIO(doc.extract_image(xref)["image"])) as raw:
            img = raw.convert("RGB")
        bbox = (
            ImageChops.difference(img, Image.new("RGB", img.size, "white"))
            .convert("L")
            .point(lambda v: 255 if v > 36 else 0)
            .getbbox()
        )
        if not bbox:
            raise ValueError(f"第 {p+1} 页出现空白示意图。")
        x, y, r, b = bbox
        return encode_figure(
            img.crop((max(0, x - 3), max(0, y - 3), min(img.width, r + 3), min(img.height, b + 3)))
        )
    clip = pdf.Rect(*rect)
    clip.intersect(doc[p].rect)
    if clip.width < 8 or clip.height < 6:
        return None
    scale = min(2.5, 1150 / clip.width, 1300 / clip.height)
    px = doc[p].get_pixmap(matrix=pdf.Matrix(scale, scale), clip=clip, alpha=False)
    img = Image.frombytes("RGB", (px.width, px.height), px.samples)
    return encode_figure(img)


def encode_figure(img):
    dest = io.BytesIO()
    img.save(dest, format="WEBP", quality=86, method=3)
    return base64.b64encode(dest.getvalue()).decode("ascii")


def choice_parts(stuff, source):
    pattern = {"wps": r"([A-D])\.", "doc": r"([A-D])[:：]", "pred": r"([A-D])[)）]"}[source]
    hits = [m for m in re.finditer(pattern, stuff)]
    entries = []
    for letter in "ABCD":
        possibilities = [
            m for m in hits if m[1] == letter and (not entries or m.start() >= entries[-1].end())
        ]
        if not possibilities:
            raise ValueError((source, letter, repr(stuff[:68])))
        entries.append(
            next(
                (m for m in possibilities if m.start() and stuff[m.start() - 1] in "\n\t "),
                possibilities[0],
            )
        )
    stem = stuff[: entries[0].start()].strip()
    opts = [stuff[m.end() : entries[i + 1].start() if i < 3 else None] for i, m in enumerate(entries)]
    return flat(stem), [flat(s) for s in opts]


def entry(sub, book, num, kind, topic, text, page=0):
    return dict(subject=sub, kind=kind, stem=text, topic=topic, refs=[[book, num, page]])


def pages(doc):
    for i, page in enumerate(doc):
        for block in page.get_text("dict", flags=0)["blocks"]:
            if block["type"] != 0:
                continue
            for line in block["lines"]:
                text = "".join(sp["text"] for sp in line["spans"]).strip()
                if text:
                    yield i, line["bbox"], text


def wpstext(doc):
    texts = []
    for p in doc:
        keep = []
        for s in p.get_text().splitlines():
            s = s.strip()
            if re.search(
                r"^(?:关注公众号|考试适用|考计算机二级|26\s*年\s*3\s*月|用小黑课堂|课?\d-\d\s*[Ww计程数软]|WPS\s*选择题|二级公共基础|课$|公共基础知识$)",
                s,
            ):
                continue
            keep.append(s)
        texts.append("\n".join(keep))
    return "\n\f\n".join(texts)


def wps(path, size):
    doc = pdf.open(path)
    text = wpstext(doc)
    marks = list(re.finditer(r"(?m)^(\d+)\.", text))
    assert len(marks) == size, (size, len(marks))
    coords = [(p, box) for p, box, s in pages(doc) if re.match(r"^\d+\.", s)]
    ends = [(p, box) for p, box, s in pages(doc) if s.startswith("本题答案：")]
    assert len(coords) == size and (size == 300 or len(ends) == size)
    pictures = [
        (p.number, fi["bbox"]) for p in doc if p.number for fi in p.get_image_info() if fi["height"] > 4
    ]
    result = []
    section = -1
    for i, m in enumerate(marks):
        n = int(m[1])
        if n == 1:
            section += 1
        code = ["basics"] * (1 if size == 400 else 3) + ["word", "sheet", "slides"] + ["common"] * 5
        p, b = coords[i]
        page = p + 1
        raw = text[m.end() : marks[i + 1].start() if i < size - 1 else None].strip()
        if size == 400:
            body, answer = re.split("本题答案[:：]", raw, maxsplit=1)
            ans = answer.strip()[0]
            reason = flat(re.sub(r"^.*?解析[：:]", "", answer, count=1, flags=re.S))
            ep, eb = ends[i]
        else:
            ans = re.search(r"[（(]\s*([A-D])\s*[)）]", raw.split("A.")[0])[1]
            body = re.sub(r"[（(]\s*[A-D]\s*[)）]", "（ ）", raw, count=1)
            reason = ""
            ep, eb = coords[i + 1] if i + 1 < size else (doc.page_count, [0, 0])
        stem, opts = choice_parts(body, "wps")
        row = entry("wps", "w" + str(size), i + 1, "choice", code[section], stem, page)
        row.update(options=opts, answer="ABCD".index(ans), explain=reason)
        imgs = [art(doc, ip, bb) for ip, bb in pictures if (p, b[1] - 2) <= (ip, bb[1]) < (ep, eb[1] - 1)]
        if any(imgs):
            row.update(pics=[v for v in imgs if v])
        if i == 141:
            row["explain"] = re.sub("公共基础部分$", "", row["explain"])
        result.append(row)
    doc.close()
    return result


def markers(doc, version, start):
    """Both booklets use drawn boxes for blanks. Preserve their location in the text."""
    for p in doc:
        n = p.number
        if n < start:
            continue
        if version == "p23":
            for shape in p.get_drawings():
                r = shape["rect"]
                if 71.1 < r.width < 71.4 and r.height < 1.5:
                    yield n, (r.x0, r.y1 - 9.4, r.x1, r.y1 + 2.2)
        else:
            for h in p.get_image_info():
                if (h["width"], h["height"]) == (148, 36):
                    x, y, u, v = h["bbox"]
                    yield n, (x, v - 10.1, u, v + 3.7)


def col(page, box):
    return 2 * page + int(box[0] >= 306)


def ask(line):
    return re.match(r"^(\d+)[)）]", line)


def readbook(doc, version):
    lines = list(pages(doc))
    anchors = [(p, box, int(ask(s)[1])) for p, box, s in lines if ask(s)]
    assert [a[2] for a in anchors] == list(range(1, 583 if version == "p23" else 601))
    figs = [
        (col(p.number, h["bbox"]), p.number, h["bbox"])
        for p in doc
        for h in p.get_image_info()
        if h["height"] > 6 and not (version == "p24" and (h["width"], h["height"]) == (148, 36))
    ]
    arr = []
    for p, box in markers(doc, version, anchors[400][0]):
        arr.append((col(p, box), box[1], box[0], "◊"))
    for p, box, s in lines:
        if box[1] < 62 or re.match(r"^202[34]\..+预测题", s):
            continue
        arr.append((col(p, box), box[1], box[0], s))
    arr.sort()
    start = 0
    for j, t in enumerate(arr):
        if arr[start][0] != t[0] or t[1] - arr[start][1] > 4:
            arr[start:j] = sorted(arr[start:j], key=lambda a: a[2])
            start = j
    text = "\n".join(s[3] for s in arr)
    pts = list(re.finditer(r"(?m)^(\d+)[)）]", text))
    assert [int(m[1]) for m in pts] == list(range(1, len(anchors) + 1))
    answers = [(p, box) for p, box, s in lines if "答案：" in s]
    assert len(answers) == len(anchors)
    for i, m in enumerate(pts):
        p, b, n = anchors[i]
        raw = text[m.end() : pts[i + 1].start() if i + 1 < len(pts) else None]
        prompt, ans = raw.split("答案：")
        ep, end = answers[i]
        coords = [
            (ip, rc)
            for c, ip, rc in figs
            if (col(p, b), b[1] - 3) <= (c, rc[1]) < (col(ep, end), end[1] - 2)
        ]
        yield p + 1, n, prompt.strip(), ans.strip(), coords


def prediction(doc, version):
    rows = []
    for page, n, raw, answer, coords in readbook(doc, version):
        if n <= 400:
            stem, options = choice_parts(raw, "pred")
            q = entry("embedded", version, n, "choice", "digital", stem, page)
            q.update(answer="ABCD".index(answer[0]), options=options)
        else:
            if version == "p24":
                raw = fix_boxes(n, flat(raw))
                if n in [484, 513]:
                    answer = answer.removesuffix(" 分")
            text = flat(raw).replace("◊", "【1】", 1).replace("◊", "【2】", 1)
            q = entry("embedded", version, n, "fill", "digital", text, page)
            a, b = re.search(r"\[1\]\s*[:：]\s*(.*?)\s*\[2\]\s*[:：]?\s*(.+)", flat(answer)).groups()
            q.update(keys=[a, b])
        imgs = [art(doc, p, b, embedded=True) for p, b in coords]
        if any(imgs):
            q.update(pics=[s for s in imgs if s])
        rows.append(q)
    return rows


def fix_boxes(n, text):
    edits = {
        413: [("颜色模型为模型 ◊", "颜色模型为 ◊ 模型"), ("颜色模型为模型◊", "颜色模型为◊模型")],
        542: [
            ("采用不同 ◊ 方式", "采用不同方式"),
            ("采用不同◊方式", "采用不同方式"),
            ("一般使用方式", "一般使用 ◊ 方式"),
        ],
        430: [("最先传输的是设备", "最先传输的是◊设备"), ("最后传输的是信息", "最后传输的是◊信息")],
        455: [("的值为，", "的值为◊，"), ("大小为字节", "大小为◊字节")],
        510: [("应为电平", "应为◊电平"), ("电流为 mA", "电流为◊ mA")],
        513: [("最多个", "最多◊个"), ("中的环节", "中的◊环节")],
        551: [("统称为，", "统称为◊，"), ("部件为。", "部件为◊。")],
        570: [("A 为，", "A 为◊，"), ("B 为。", "B 为◊。")],
        585: [("的 ◊ 连接类型有连接类型和", "的连接类型有 ◊ 连接类型和")],
    }
    for a, b in edits.get(n, []):
        text = text.replace(a, b)
    return text


def table_keys(s, n):
    keys = re.findall(r"(\d+)[:：]([^\n\x0c]+)", s)
    assert list(map(int, (t[0] for t in keys))) == list(range(1, n + 1)), len(keys)
    return [v.strip() for _, v in keys]


def exam(path, i):
    raw = read_legacy(path)
    raw = re.sub(r"\x13[^\x14]*\x14([^\x15]+)\x15", r" \1", raw)
    t, a = raw.split("选择题答案")
    a, b = a.split("二、填空题答案")
    b, c = b.split("三、综合题")
    mc = "".join(re.findall(r"：([A-D]{5})", a))
    fk = table_keys(b, 40)
    ck = table_keys(c, 20)
    t, case = t.split("三、综合题", 1)
    t, fill = t.split("二、填空题")
    case = re.split(r"\x0c+\s*第", case.replace("\x0c\n\x0c", "\x0c"))[0].strip()
    case = re.sub(r"^\d+:", "", case)
    casestr = re.sub(r"[\x00-\x08\x0b-\x1f]", " ", case)
    case = re.sub(r" *\n *\n+", "\n", casestr).strip()
    rows = []
    ref = "r" + str(i)
    for j, z in enumerate(re.split(r"(?m)^\s*\d+[:：]", t)[1:]):
        stem, options = choice_parts(z, "doc")
        q = entry("embedded", ref, j + 1, "choice", "digital", stem)
        q.update(options=options, answer="ABCD".index(mc[j]))
        rows.append(q)
    assert len(rows) == len(mc) == 40
    for j, z in enumerate(re.split(r"(?m)^\s*\d+[:：]", fill)[1:]):
        s = re.sub(
            r"_*\s*【\d+】\s*_*",
            lambda m: "【" + str((int(re.search(r"\d+", m[0])[0]) - 1) % 2 + 1) + "】",
            z,
        )
        q = entry("embedded", ref, j + 41, "fill", "digital", flat(s))
        q.update(keys=fk[j * 2 : j * 2 + 2])
        rows.append(q)
    q = entry("embedded", ref, 61, "case", "digital", case)
    q.update(keys=ck)
    rows.append(q)
    assert len(rows) == 61
    return rows


# Source numbers are independent of the numbering printed at the start of each chapter.
def merge_wps(full, short):
    offsets = [(157, 10), (195, 20), (210, 10), (255, 30)]
    for k, q in enumerate(short):
        i = k + sum(step for at, step in offsets if k >= at)
        row = full[i]
        if same(row) != same(q):
            # Some versions spell the last option differently or omit punctuation.
            from difflib import SequenceMatcher

            assert i == 327 or SequenceMatcher(None, norm(row["stem"]), norm(q["stem"])).ratio() > 0.67, (
                i,
                k,
            )
            assert all(
                SequenceMatcher(None, norm(x), norm(y)).ratio() > 0.7
                for x, y in zip(row["options"], q["options"])
            ), (i, k)
        if i + 1 in (96, 131):
            row["options"] = q["options"]
        if row["answer"] != q["answer"]:
            assert i == 60
            row["review"] = (
                "两册答案不一致。300 题版选 C（视频），400 题版选 D（附件）。PDF 面板与入口随版本变化，先在考试环境核对导航栏。本题仅供查阅。"
            )
        row["refs"] += q["refs"]
    for row in full:
        if not any(row["options"]):
            assert len(row["pics"]) == 4
            row["options"] = ["见图 " + v for v in "ABCD"]
    return full


def lesson(i, n):
    if n == 61:
        return "hardware"
    if n > 40:
        return (
            "digital"
            if n <= 43
            else "arm" if n <= 48 else "hardware" if n <= 53 else "os" if n <= 58 else "tools"
        )
    return (
        "digital"
        if n <= 8
        else "arm" if n <= 18 else "hardware" if n <= 28 else "os" if n <= 38 else "tools"
    )


# Text supplements supply the missing premises. They do not purport to reproduce a missing figure.
context = {
    "r5.61": "按低地址向量表作答。第 8 空只需填写分母。题册的取整与减一符号有缺损，完整分频公式以芯片手册为准。",
    "r6.61": "第 15 空的单位在原题中损坏，按 8 kHz 采样时钟还原为微秒。第 3 题段的 PCLK 仅按给定练习值计算。",
    "r1.61": "原题键盘规格有缺字。按 4 根行线和 4 根列线，补为 4×4 矩阵。",
    "r4.61": "原文分辨率缺字，按题册给出的单帧容量反推为 320×240。每像素 16 位，1 KiB=1024 B，1 MiB=1024 KiB。串口按 8N1 计算。RTC 控制位在 bit0，间隔寄存器最高位使能，低七位计数，时基 128 Hz。",
    "r6.6": "原文分辨率中的问号按乘号理解。",
    "r3.61": "以文字补足缺图。段位从低到高为 a、b、c、d、e、f、g、dp。键盘取 4×4，行列均低有效。数字 6 在 GPE1 行、GPE6 列，确认键在 GPE0 行、GPE7 列。位选低有效，异常向量采用低地址布局。",
    "r1.28": "段位约定为 a 顶、b 右上、c 右下、d 底、e 左下、f 左上、g 中、dp 小数点。小数点熄灭。",
    "r3.22": "按标准四线主从连接判断。主设备提供串行时钟，两条数据线分别从主到从、从从到主，另有一条片选线。",
    "r3.41": "以文字补足框图。A 是取指、译码和执行指令的核心。B 由显示屏、按键等人机交互部件组成。",
    "r3.52": "以文字补足电路。图 (a) 各发光二极管公共端接正电源，拉低段线点亮。图 (b) 公共端接地，拉高段线点亮。",
    "r4.25": "a 至 f 从最上方起顺时针排列，g 为中段，dp 为小数点且不亮。",
    "r4.41": "以文字补足框图。A 执行加减及按位逻辑运算。B 位于 CPU 外，保存指令及数据。",
    "r5.41": "以文字补足框图。数据方向为传感器 → A → 处理器 → B → 执行机构。",
    "r5.52": "按行扫描，控制器依次拉低一行并采样有上拉电阻的列线电平。",
    "r5.53": "按共阳数码管补足题设，位序为 dp g f e d c b a，最低位控制上横段，小数点不亮，段线低有效。",
    "r6.23": "补充接线条件。KEY1 至 KEY6 分别接 GPF1 至 GPF6，各脚由电阻上拉，按下时接地。",
    "r6.24": "a 至 f 从最上方起顺时针排列，g 为中段，dp 为小数点且不亮。",
    "r6.51": "以文字补足帧格式。线路空闲高电平 → ①低电平 → 数据位 → 可选校验位 → ②高电平 → 空闲。",
    "p24.554": "层次结构自上而下为 B → A → 核心服务 → 核心操作系统。",
}

review_only = {
    "r4.57": "原答案给两个空都填串行口，但题意是列举不同装载路径，不存在唯一组合。常见路径有串口、网络、USB 等，还要看引导器配置。",
    "r3.12": "原键按“普通外部中断称 IRQ，快速中断称 FIQ”的教材命名区分。若按信号来源理解，FIQ 也可以由外部触发，仅凭“外部”不足以判为错误。",
    "r5.24": "原文没有附上 (a) 到 (d) 的四幅接线图，无法据图排除选项。设计时应检查 LED 极性、限流电阻与 GPIO 的灌拉电流限值，必要时增加驱动级。原答案只作记录。",
    "p23.405": "题库键把发送端写在前面。标准以太网帧在前导部分之后先列目的 MAC，再列源 MAC，帧尾为 FCS。原题只写局域网，没有限定帧格式。",
    "p24.430": "题库键把发送端写在前面。以太网帧先列目的 MAC，再列源 MAC，帧尾为 FCS。这里保留题库键作对照。",
    "p23.450": "SUBS 从 10 减 1 时不借位，C 为 1，BCC 不跳转。题库键 55 采用了累加到 1 的假设，需要把 BCC 改为 BNE 才符合这一意图。还应把结果区放进可写内存。",
    "p23.480": "SUBS 首次由 100 减 1 时不借位，C 为 1，BCC 不回跳。题库键 5050 依赖 BNE 等循环条件，且结果区必须可写。0x13BA 是 5050 的十六进制表示。",
    "p24.455": "SUBS 首次由 100 减 1 时不借位，C 为 1，BCC 不回跳。题库键采用了完整累加的假设，与当前分支条件不符。结果区也需要可写。",
}
manual = {
    "r1.30": "按这道旧题的教材分类，VxWorks、pSOS 与 μC/OS-II 为一组。工程上判断硬实时性还需验证特定配置下的最坏响应时间，不能只看操作系统名称。",
    "r1.35": "核对“不是必须”。可重入代码、中断管理、节拍源和任务栈支撑调度与现场恢复，经典 μC/OS-II 可在没有 MMU 的微控制器上运行。",
    "r1.43": "前一空问无线局域网的 IEEE 802.11 系列。后一空按原题所列历史速率档填写 108，不能把这个数当作全部 Wi-Fi 设备的上限。",
    "r1.46": "CPSID 的 D 表示禁止，CPSIE 的 E 表示使能。操作数 I 选择普通中断屏蔽位，不能和复位或不可屏蔽中断混淆。",
    "r1.56": "按本卷术语，先看必须完成的时间约束，再看没有中断干扰时的执行用时。实际分析中还要区分绝对截止时刻与相对时限。",
    "r1.58": "按题干给出的量级从短到长填强、普通、弱。工程中硬实时和软实时还取决于错过截止期的后果，不能单看时间单位。",
    "r2.48": "相等时 Z=1，条件为 EQ。无符号大于要求 C=1 且 Z=0，用 HI。更新标志还要 S。统一语法可写 ADDSEQ 和 SUBSHI，传统写法为 ADDEQS 和 SUBHIS。题册第一空的 ADDCEQ 不作为正确指令。",
}

aliases = {
    (1, 3): "Flash|闪存",
    (1, 5): "802.11|IEEE 802.11",
    (1, 7): "快速中断|FIQ",
    (1, 8): "复位|RESET",
    (1, 17): "外围|外设",
    (1, 27): "引导|启动引导",
    (1, 38): "构件|组件",
    (1, 40): "g|-g",
    (2, 1): "英|英国",
    (2, 7): "复位|RESET",
    (2, 8): "外部中断请求|IRQ",
    (2, 15): "ADDSEQ R3,R1,R2|ADDEQS R3,R1,R2",
    (2, 16): "SUBSHI R3,R1,R2|SUBHIS R3,R1,R2",
    (2, 25): "主机输入从机输出|主入从出|MISO",
    (2, 26): "主机输出从机输入|主出从入|MOSI",
    (3, 1): "中央处理器|处理器|CPU",
    (3, 2): "用户界面|人机界面",
    (3, 4): "JPEG|JPG",
    (3, 5): "Wi-Fi|WiFi",
    (3, 7): "复位|RESET",
    (3, 8): "外部中断请求|IRQ|外部中断",
    (3, 11): "堆栈指针|SP|栈指针|R13",
    (3, 12): "链接寄存器|程序链接寄存器|LR|R14",
    (3, 28): "软|弱",
    (3, 22): "高阻|高阻态",
    (3, 40): "调试器|GDB",
    (4, 1): "运算器|ALU|算术逻辑单元",
    (4, 3): "JPEG|JPG",
    (4, 9): "程序状态寄存器|CPSR|当前程序状态寄存器",
    (4, 53): "使能位|RTCEN|使能",
    (4, 54): "关闭|清零|清除",
    (4, 33): "串行口|串口",
    (4, 34): "串行口|串口",
    (4, 36): "减1|-1|减一",
    (5, 1): "输入|input",
    (5, 2): "输出|output",
    (5, 4): "JPEG|JPG",
    (5, 5): "无线接入点|AP|接入点",
    (5, 9): "冯·诺依曼|冯.诺依曼|冯诺依曼|冯-诺依曼|Von Neumann",
    (5, 10): "哈佛|Harvard",
    (5, 13): "30000|0x7530",
    (5, 14): "10000|0x2710",
    (5, 19): "频率|周期",
    (5, 20): "位数|位宽",
    (5, 21): "时钟信号|时钟",
    (5, 22): "选择|片选",
    (5, 23): "出|输出",
    (5, 24): "入|输入",
    (5, 28): "任务执行预设时间|预设时间",
    (5, 29): "虚拟机管理软件|虚拟机管理|Hypervisor",
    (5, 30): "指令集模拟器|指令级模拟器|指令模拟|指令级模拟|ISS",
    (5, 31): "0|零",
    (5, 32): "1|一",
    (5, 35): "中断服务程序|中断服务子程序|中断服务例程|中断处理程序|中断处理子程序|中断服务|中断处理|ISR",
    (5, 38): "-g|g",
    (6, 1): "中央处理器|处理器|微处理器|中央处理机|处理机|CPU",
    (6, 2): "输入/输出|输入输出|I/O|IO",
    (6, 3): "数码相机|互联网|电脑|计算机",
    (6, 5): "蓝牙|Bluetooth",
    (6, 18): "程序代码|程序|代码",
    (6, 21): "起始|起|START",
    (6, 22): "停止|止|终止|STOP",
    (6, 27): "吞吐量|吞吐率",
    (6, 29): "内核|kernel",
    (6, 30): "驱动程序|driver|驱动",
    (6, 31): "加电|上电|复位|启动",
    (6, 32): "bootloader|引导加载|引导",
    (6, 33): "操作系统|OS",
    (6, 34): "内核|系统|操作系统|OS",
    (6, 39): "Simple|简单",
    (1, 59): "创建任务|建立任务",
    (1, 60): "OSStart()|OSStart",
    (2, 45): "(9600×16)+0.5|(9600*16)+0.5|153600+0.5",
    (2, 60): "BL _main|BL main",
    (3, 51): "i<<=1|i=i<<1|i*=2|i=i*2",
    (3, 56): "UART|串口",
    (3, 60): "分支|跳转|B",
    (4, 59): "启动引导|引导加载|Bootloader",
    (4, 60): "根|根文件",
    (5, 48): "115200*16|16*115200|1843200",
    (5, 57): "BL _main|BL main",
    (5, 59): "外部中断|中断",
    (5, 60): "堆栈|栈",
    (6, 47): "定时|定时器",
    (6, 53): "3400|4000|3.4k|4k",
    (6, 60): "OSTaskCreate()|OSTaskCreate|OSTaskCreateExt()|OSTaskCreateExt",
}


def accepted(key, i, n):
    if (i, n) in aliases:
        return aliases[i, n].split("|")
    if i and re.match(r"^0x", key):
        values = list(dict.fromkeys(re.findall(r"~?0x[0-9a-fA-F]+|(?<!\S)\d+(?=\s|$)", key)))
    elif i:
        values = [key]
    elif re.search(r"(?i)\bR\d+\s*,", key):
        values = re.split(r",\s*(?=(?:CMP|SUBS|ANDNES|TEQ|LSL)\s+R)", key)
    else:
        values = re.split(r"[,，]", key)
    out = []
    for value in values:
        value = value.strip()
        if value and value not in out:
            out.append(value)
            if re.fullmatch(r"[A-Za-z0-9_]+\(\)", value):
                out.append(value[:-2])
    return out


def prepare(q, guidance):
    v, n, _ = q["refs"][0]
    tag = f"{v}.{n}"
    i = int(v[1:]) if v[0] == "r" else 0
    if tag in review_only:
        q["review"] = review_only[tag]
    if tag in context:
        q["context"] = context[tag]
    if i:
        q["stem"] = (
            q["stem"]
            .replace("4?的阵列", "4×4 的阵列")
            .replace("320?40", "320×240")
            .replace("4096 ?3072", "4096 × 3072")
            .replace("厖", "…")
            .replace("霤/OS", "μC/OS")
            .replace("靤。", "μs。")
        )
        assert not re.search(r"[\x00-\x09\x0b-\x1f]", q["stem"])
    if v[0] == "p":
        pos = n if n <= 400 else n - 400
        ends = [80, 180, 280, 380] if n <= 400 else [30, 80, 130, 180]
        q["topic"] = ["digital", "arm", "hardware", "os", "tools"][sum(pos > x for x in ends)]
        if tag == "p24.530":
            q["stem"] = q["stem"].replace("２15", "2¹⁵").replace("码的形式寄存器年", "码的形式保存年")
        elif tag == "p23.498":
            q["stem"] = q["stem"].replace("1MB=220", "1MB=2²⁰")
        elif tag == "p23.224":
            q["options"][2] = q["options"][2].replace("220B", "2²⁰ B")
        if tag == "p24.554":
            q["stem"] = q["stem"].split("。")[0] + "。"
    elif i:
        q["topic"] = lesson(i, n)
    if tag in manual:
        q["explain"] = manual[tag]
    elif tag in guidance:
        info = guidance[tag]
        if isinstance(info, list):
            q["steps"] = info
        else:
            q["explain"] = info
    if q["kind"] == "case":
        if i >= 3:
            q["explain"] = {
                3: "先把显示段选、位选和键盘行列分别对应到引脚。逐位推算输入输出掩码，最后用串口帧宽与低向量表核对通信和跳转。",
                4: "先按分辨率和位深计算每帧容量，统一换成字节。串口按完整数据帧计时，RTC 则从时基、计数和使能位三个条件推导。",
                5: "先分清异常向量与实际服务程序地址，再把时钟、分频和波特率代入同一公式。按寄存器位域核对每一个写入值。",
                6: "先拆分控制、通信和语音任务。时钟先换成 Hz，再逐步计算计数周期和采样间隔，最后按共享资源与任务调度的要求选择内核服务。",
            }[i]
        q["stem"], q["extra"] = re.split(
            r"\n(?=说明：下面是试题解答|附录：三、综合题)", q["stem"], maxsplit=1
        )
        q["stem"] = re.sub(r"[_＿]*【(\d+)】[_＿]*", r"【\1】", q["stem"])
        assert [int(x) for x in re.findall(r"【(\d+)】", q["stem"])] == list(range(1, 21))
    if "keys" in q:
        q["solutions"] = [accepted(key, i, (n - 41) * 2 + j + 1) for j, key in enumerate(q.pop("keys"))]
    return q


def bundle(books, guidance):
    result = merge_wps(books["w400"], books["w300"])
    seen = {}
    for v in ["r" + str(i) for i in range(1, 7)] + ["p24", "p23"]:
        for q in books[v]:
            q = prepare(q, guidance)
            k = same(q)
            if k not in seen:
                seen[k] = q
                result.append(q)
            else:
                prev = seen[k]
                # Never transfer a letter onto reordered choices.
                if q["kind"] == "choice":
                    assert q["answer"] == prev["answer"]
                    assert list(map(norm, q["options"])) == list(map(norm, prev["options"]))
                else:
                    for left, right in zip(prev["solutions"], q["solutions"]):
                        assert set(map(norm, left)) & set(map(norm, right))
                        left.extend(a for a in right if a not in left)
                prev["refs"] += q["refs"]
                for field in ("pics", "explain", "context", "review"):
                    if field in q:
                        prev.setdefault(field, q[field])
    for q in result:
        assert q["stem"] and "◊" not in q["stem"]
        if q["kind"] == "choice":
            assert len(set(map(norm, q["options"]))) == 4 and all(q["options"]), q["refs"]
            assert 0 <= q["answer"] <= 3
        else:
            size = 2 if q["kind"] == "fill" else 20
            assert len(q["solutions"]) == size and all(q["solutions"])
            assert [int(s) for s in re.findall("【([0-9]+)】", q["stem"])] == list(range(1, size + 1)), q[
                "refs"
            ]
    return {"format": "ncre-companion-1", "items": result}


def annotate_wps(items, config):
    cards = [q for q in items if q["subject"] == "wps"]
    notes = config["explanations"]
    assert len(cards) == len(notes) == 400
    for i, q in enumerate(cards, 1):
        number = str(i)
        assert q["refs"][0][:2] == ["w400", i]
        q["bookNote"] = q["explain"]
        q["explain"] = notes["w400." + number]
        if number in config["review"]:
            q["review"] = config["review"][number]
        if number in config["context"]:
            q["context"] = config["context"][number]
        if i in (252, 312):
            q["options"] = [s.replace("log2n", "log₂n") for s in q["options"]]
    return len(cards)


def enhance(items, annotations):
    """Apply independent explanations and vetted keys only after source comparisons and deduplication."""
    index = {
        q["refs"][0][0] + "." + str(q["refs"][0][1]): q for q in items if q["refs"][0][0].startswith("p")
    }
    assert set(annotations["explanations"]) == set(index), set(annotations["explanations"]) ^ set(index)
    for group, fields in annotations.items():
        for key, value in fields.items():
            q = index[key]
            if group == "answers":
                assert q["kind"] == "fill" and len(value) == 2 and all(value)
                q["bookNote"] = (
                    "本题已补充可接受写法或校正答案。资料原列内容为 "
                    + " ｜ ".join(" / ".join(g) for g in q["solutions"])
                    + "。"
                )
                q["solutions"] = value
            elif group == "choice":
                assert q["kind"] == "choice" and value in range(4)
                q["bookNote"] = (
                    "资料原选项为 " + "ABCD"[q["answer"]] + "。现按配套解析校正，建议结合原页核对。"
                )
                q["answer"] = value
            elif group == "explanations":
                assert len(value) >= 15
                q["explain"] = value
            else:
                assert group in ("review", "context")
                q[group] = value
    for q in items:
        if q["kind"] == "fill" and q["refs"][0][0].startswith("p"):
            for values in q["solutions"]:
                # The parentheses can be part of the surrounding prompt or typed by the learner.
                variants = [
                    s + "()" for s in values if re.fullmatch(r"OS[A-Za-z_]+", s) and s + "()" not in values
                ]
                values.extend(variants)


def summarize(items):
    refs = collections.Counter(ref[0] for q in items for ref in q["refs"])
    return dict(
        books=dict(refs),
        entries=sum(refs.values()),
        unique=len(items),
        graded=len([q for q in items if "review" not in q]),
        review=[q["refs"] for q in items if "review" in q],
        images=sum(len(q.get("pics", [])) for q in items),
        counts={
            subject: dict(collections.Counter(q["kind"] for q in items if q["subject"] == subject))
            for subject in ("wps", "embedded")
        },
    )


def wnum(p):
    s = p.name
    return 15 if "十五" in s else 16 if "十六" in s else int(re.search(r"\d+", s)[0])


files = ["WPS.docx", "ET.xlsx", "WPP.pptx"]
selected_parts = {
    "docx": r"word/document\.xml",
    "xlsx": r"xl/(?:worksheets/sheet\d+|pivotTables/pivotTable\d+|charts/chart\d+)\.xml",
    "pptx": r"ppt/(?:presentation|slides/slide\d+|slideMasters/slideMaster\d+|slideLayouts/slideLayout\d+|charts/chart\d+)\.xml",
}


def metrics(path, spec):
    ext = path.suffix[1:].lower()
    counts = collections.Counter()
    with zipfile.ZipFile(path) as z:
        size = 0
        for part in z.infolist():
            if not re.fullmatch(selected_parts[ext], part.filename):
                continue
            size += part.file_size
            if part.file_size > 24 * 1024**2 or size > 48 * 1024**2:
                raise ValueError("XML exceeds comparison limits")
            data = z.read(part)
            if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
                raise ValueError("Not a supported Office document")
            counts.update(
                s.decode("ascii")
                for s in re.findall(rb"<(?:[A-Za-z0-9_-]+:)?([A-Za-z][A-Za-z0-9_-]*)(?=[\s/>])", data)
            )
    if not counts:
        raise ValueError("Missing document content")
    return {name: counts[name] for name in spec[ext]}


def pairs(r2):
    sets = sorted((f for f in r2.glob("【01*/*") if f.is_dir() and f.name.startswith("第")), key=wnum)
    assert list(map(wnum, sets)) == list(range(1, 17))
    for p in sets:
        start = next(x for x in p.iterdir() if x.is_dir() and "考生" in x.name)
        solution = next(x for x in p.iterdir() if x.is_dir() and "答案" in x.name)
        for name in files:
            s = list(start.rglob(name))
            if not s and wnum(p) == 16 and name == "WPS.docx":
                continue
            assert len(s) == 1
            tgt = min(solution.rglob(name), key=lambda x: len(x.parts))
            yield wnum(p), p, start, solution, s[0], tgt


def compare_rules(r2, spec):
    for i, _, _, _, s, t in pairs(r2):
        a = metrics(s, spec)
        b = metrics(t, spec)
        yield [i, s.suffix[1:].lower(), {k: [a[k], b[k]] for k in b if a[k] != b[k]}]


def build_index(paths, folders, lectures, source, directory, appname):
    import html
    from urllib.parse import quote

    esc = html.escape

    def link(p, label):
        if isinstance(p, Path):
            if not p.exists():
                raise FileNotFoundError(p)
            addr = p.resolve().as_uri()
        else:
            addr = p
        return (
            '<a href="' + esc(addr, quote=True) + '" target="_blank" rel="noopener">' + esc(label) + "</a>"
        )

    def jump(v, label="开始练习"):
        return link(quote(appname) + "#library/" + v, label)

    cards = []
    for i in range(1, 17):
        rows = [r for r in folders if r[0] == i]
        _, folder, start, solution, _, _ = rows[0]
        exams = sorted(p for p in folder.iterdir() if p.suffix.lower() in [".docx", ".pdf"])
        if not exams:
            raise FileNotFoundError("WPS paper " + str(i))
        head = "".join(
            link(p, ("文字解析" if "解析" in p.name else "题目") + " · " + p.suffix[1:].upper())
            for p in sorted(exams, key=lambda p: "解析" in p.name)
        )
        entries = []
        for _, _, _, _, a, b in rows:
            title = {".docx": "文字", ".pptx": "演示", ".xlsx": "表格"}[a.suffix.lower()]
            entries.append(
                '<div class="files"><b>'
                + title
                + "</b>"
                + link(a.parent, "素材文件夹")
                + link(b, "答案文件")
                + "</div>"
            )
        if i == 16:
            entries.insert(0, "<p>本套无新增文字任务。整套训练中另配文字补练。</p>")
        cards.append(
            '<article id="wps-'
            + str(i)
            + '"><small>WPS OFFICE</small><h3>第 '
            + str(i).zfill(2)
            + " 套</h3><div>"
            + head
            + "</div>"
            + "".join(entries)
            + "<div>"
            + link(start, "考生文件夹")
            + link(solution, "答案目录")
            + jump("wps-" + str(i) + "-local", "进入练习")
            + "</div></article>"
        )
    sections = []

    def section(ident, name, body):
        sections.append(
            '<section id="'
            + ident
            + '"><h2>'
            + name
            + '</h2><div class="grid">'
            + body
            + "</div></section>"
        )

    section("wps", "WPS 上机 · 16 套", "".join(cards))

    def group(ident, title, buttons, sub="资料册"):
        return (
            '<article id="'
            + ident
            + '"><small>'
            + sub
            + "</small><h3>"
            + esc(title)
            + "</h3><div>"
            + buttons
            + "</div></article>"
        )

    section(
        "books",
        "WPS 选择题与复习清单",
        "".join(
            group(
                k,
                "精选 " + k[1:] + " 题",
                link(paths[k], "查看题册") + jump("wps-book-" + k, "按原题号练习"),
            )
            for k in ("w400", "w300")
        )
        + group(
            "notes",
            "自测与考点梳理",
            "".join(link(x, x.stem) for x in sorted((source / "R2").glob("【03*/*.pdf"))),
        ),
    )
    section(
        "r3-volume",
        "嵌入式 · 6 套",
        "".join(
            group(
                "r" + str(i),
                "第 " + str(i).zfill(2) + " 套",
                link(paths["r" + str(i)], "查看原卷 DOC")
                + jump("embedded-book-r" + str(i), "题号检索")
                + jump("embedded-" + str(i) + "-local", "进入套练"),
                "EMBEDDED",
            )
            for i in range(1, 7)
        ),
    )

    def extracted(p, label):
        return link(quote(p.relative_to(directory).as_posix()), label)

    section(
        "predict",
        "嵌入式 · 冲刺预测与笔记",
        "".join(
            group(
                k,
                name,
                extracted(paths[k], "查看题册") + jump("embedded-book-" + k, "进入练习"),
                "预测资料",
            )
            for k, name in [("p23", "2023 年 9 月"), ("p24", "2024 年 3 月")]
        )
        + group(
            "notebook",
            "复习笔记",
            "".join(link(x, "查看笔记 PDF") for x in sorted((source / "R3").glob("*.pdf"))),
        ),
    )
    section(
        "chapters",
        "嵌入式 · 课件分章",
        "".join(
            group(
                "chapter" + str(j),
                "第 " + str(j) + " 章",
                "".join(extracted(p, p.stem) for p in lectures if p.name.startswith("第" + str(j))),
            )
            for j in range(1, 6)
        ),
    )
    template = (Path(__file__).parent / "navigation.html").read_text("utf8")
    result = template.replace("@@BODY@@", "".join(sections)).replace("@@APP@@", quote(appname))
    (directory / "资料导航.html").write_text(result, "utf8")


def collect(source, directory, app):
    if not __debug__:
        raise RuntimeError("Do not disable extraction checks with -O")
    source = source.resolve()
    directory = directory.resolve()
    project = Path(__file__).resolve().parent.parent
    if (
        directory.is_relative_to(project)
        or directory.is_relative_to(source)
        or source.is_relative_to(directory)
    ):
        raise ValueError("请将个人输出放在公开仓库及原始资料目录之外。")
    r2 = source / "R2"
    r3 = source / "R3"
    html = app.read_text("utf8")
    anchor = '<div id="app"></div>'
    if html.count(anchor) != 1 or 'id="personal-pack"' in html or "ncre-companion-1" not in html:
        raise ValueError("需要 1.2.0 或更新版公开离线 HTML。")
    paths = {}
    books = {}
    for size in (400, 300):
        name = "w" + str(size)
        paths[name] = next(r2.rglob("*%d*.pdf" % size))
        books[name] = wps(paths[name], size)
    for i in range(1, 7):
        name = "r" + str(i)
        paths[name] = next(r3.glob(f"*{i}套.doc"))
        books[name] = exam(paths[name], i)
    directory.mkdir(parents=True, exist_ok=True)
    copy = directory / "三级课件"
    copy.mkdir(exist_ok=True)
    if copy.is_symlink() or copy.resolve().parent != directory:
        raise ValueError("输出目录不能为链接。")
    from study_index import study_index

    lectures = []
    name = "等考研习室-个人版.html"
    with zipfile.ZipFile(next(r3.glob("*.zip")), metadata_encoding="gbk") as z:
        reader = study_index(source, directory, name, z)
        # Do not unpack video, audio or programs. Flatten file names and validate each destination.
        for e in z.infolist():
            if not e.filename.lower().endswith(".pdf"):
                continue
            if e.file_size > 64 * 1024**2:
                raise ValueError("课件体积超过限制。")
            path = copy / Path(e.filename).name
            if path.resolve().parent != copy.resolve():
                raise ValueError("课件路径不合法。")
            blob = z.read(e)
            if not blob.startswith(b"%PDF-"):
                raise ValueError("课件格式异常。")
            path.write_bytes(blob)
            if "押题" in path.stem:
                key = "p23" if "2023" in path.stem else "p24"
                paths[key] = path
                with pdf.open(path) as doc:
                    books[key] = prediction(doc, key)
            else:
                lectures.append(path)
    notes = json.loads((project / "scripts/companion-notes.json").read_text("utf8"))
    res = bundle(books, notes)
    checks = json.loads((project / "scripts/prediction-notes.json").read_text("utf8"))
    enhance(res["items"], checks)
    wn = annotate_wps(res["items"], json.loads((project / "scripts/wps-notes.json").read_text("utf8")))
    spec = json.loads((project / "src/bank/metrics.json").read_text("utf8"))
    res["checks"] = list(compare_rules(r2, spec))
    from office_source import operations

    extra = json.loads((project / "scripts/office-notes.json").read_text("utf8"))
    res["labs"] = list(operations(pairs(r2), extra, encode_figure))
    report = summarize(res["items"])
    report["labs"] = len(res["labs"])
    report["labSteps"] = sum(len(q["steps"]) for q in res["labs"])
    report["labNotes"] = sum(len(q["steps"]) for q in res["labs"] if q["authored"])
    report["labFigures"] = sum(len(row) == 4 for q in res["labs"] for row in q["steps"])
    report["gradedIncludingLabs"] = report["graded"] + report["labs"]
    report["uniqueIncludingLabs"] = report["unique"] + report["labs"]
    assert (report["labs"], report["labSteps"], report["labNotes"], report["labFigures"]) == (
        47,
        444,
        55,
        20,
    )
    report["wpsNotes"] = wn
    report["predictionNotes"] = len(checks["explanations"])
    report["verifiedAnswers"] = sorted(set(checks["choice"]) | set(checks["answers"]))
    report["officeFiles"] = len(res["checks"])
    report["comparisons"] = sum(len(t[2]) for t in res["checks"])
    report["chapterPDFs"] = len(lectures)
    report["readingIndex"] = reader
    assert report["entries"] == 2248 and report["officeFiles"] == 47, report
    text = json.dumps(res, ensure_ascii=False, separators=(",", ":"))
    assert not re.search(r"(?i)file:///|[a-z]:\\\\|<script\b", text)
    assert len(text.encode("utf8")) < 16 * 1024**2
    (directory / "个人题库.json").write_text(text, "utf8")
    (directory / "核对清单.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), "utf8")
    script = (
        '<script type="application/json" id="personal-pack">' + text.replace("<", r"\u003c") + "</script>"
    )
    (directory / name).write_text(html.replace(anchor, anchor + script), "utf8")
    build_index(paths, list(pairs(r2)), lectures, source, directory, name)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="为已持有相应 R2、R3 资料的学习者整理本地题库。")
    p.add_argument("input", type=Path, help="同时含 R2 和 R3 的目录")
    p.add_argument("output", type=Path, help="仓库外的个人目录")
    p.add_argument(
        "--app", type=Path, default=Path(__file__).resolve().parent.parent / "artifacts/NCRE-Practice.html"
    )
    args = p.parse_args()
    collect(args.input, args.output, args.app)
