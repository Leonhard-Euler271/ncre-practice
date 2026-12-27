"""Read only the text of the user's own task sheets and answer guides, offline."""

import io
from PIL import Image
import re
import zipfile
from xml.etree import ElementTree
import pymupdf as pdf


def task_text(path, n):
    if path.suffix.lower() == ".docx":
        with zipfile.ZipFile(path) as z:
            part = z.getinfo("word/document.xml")
            if part.file_size > 12 * 1024**2:
                raise ValueError("单份题目 XML 超出预期大小。")
            doc = ElementTree.fromstring(z.read(part))
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        return "\n".join("".join(t.text or "" for t in para.iter(ns + "t")) for para in doc.iter(ns + "p"))
    with pdf.open(path) as doc:
        lines = []
        for pg in doc:
            for block in pg.get_text("dict", flags=0)["blocks"]:
                for row in block.get("lines", []):
                    x, y, *_ = row["bbox"]
                    if abs(row["dir"][1]) > 0.01 or (n == 14 and x > 270 and y > 765):
                        continue
                    t = "".join(span["text"] for span in row["spans"]).strip()
                    if n == 14 and 70 < x < 95 and t.isdigit() and 1 <= int(t) <= 10:
                        t = chr(0x245F + int(t)) + " "
                    lines.append(t)
        return "\n".join(lines)


def lab_parts(text, n, answer):
    if not answer and n in (11, 12):
        pattern = r"(?m)^(?=打开考生文件夹下的素材文档[“\x22](?:WPS|ET|WPP)\.)"
        text = re.sub(r"(?m)^WPS(?:文字|表格|演示)\s*$", "", text)
    elif answer and n <= 12:
        pattern = r"(?:第十[一二]套)?WPS(?:文字|表格|演示)\d*(?:解析)?(?=\s*(?:[（(]|主要考|注意|注|提示|步骤|打开|\n|$))"
    else:
        pattern = r"(?m)^(?:[一二三]、)?(?:WPS|Word|Excel|PPT)\s*(?:文字|表格|演示)题?(?:目要求：|【.*?】|（本次无新增）)?\s*$"
    marks = list(re.finditer(pattern, text))
    assert len(marks) == 3, (n, answer, [m[0] for m in marks])
    for j, m in enumerate(marks):
        if n == 16 and j == 0:
            continue
        t = text[m.end() : marks[j + 1].start() if j < 2 else len(text)].strip()
        yield ["word", "sheet", "slides"][j], t.strip()


def tidy(t):
    lines = []
    for l in t.splitlines():
        s = l.strip()
        if not s:
            continue
        if (
            lines
            and not re.match(r"^(?:[①-⑳]|步骤|\d+[.、．]|[（(]\d+[)）]|注意|提示|注[：:])", s)
            and not re.search(r"[。；;：:？！!?]$|^[①-⑳]$", lines[-1])
            and len(lines[-1]) > 13
        ):
            lines[-1] += s
        else:
            lines.append(s)
    return "\n".join(lines)


def tasks(t, n, k):
    t = re.sub(r"(?m)^9 \. ", "9. ", t)
    if n == 11 and k == "sheet":
        # The first item of section 6 and the two sheet 10 sub-items are displaced by PDF text order.
        def move(pattern, where):
            nonlocal t
            m = re.search(pattern, t, flags=re.M | re.S)
            assert m
            part = m[0]
            t = t[: m.start()] + t[m.end() :]
            at = t.index(where)
            t = t[:at] + part + t[at:]

        move(r"^①对数据区域进行多条件排序.*?(?=^6\.)", "②对数据区域应用筛选")
        move(r"^7\.在.*?(?=^①按)", "8.以")
    found = list(re.finditer(r"(?m)^(\d{1,2})[.、．](?!\d)", t))
    if n <= 7:
        found = [m for m in found if m.group(0).endswith(".")]
    if (n, k) == (4, "word"):
        found = found[:9] + found[10:]
    main = tidy(t[: found[0].start()])
    chunks = {}
    for j, m in enumerate(found):
        no = int(m[1])
        assert no not in chunks, (n, k, no)
        chunks[no] = tidy(t[m.end() : found[j + 1].start() if j + 1 < len(found) else None])
    assert sorted(chunks) == [
        j for j in range(1, max(chunks) + 1) if not (n == 14 and k == "sheet" and j == 5)
    ], (n, k, list(chunks))
    return main, dict(sorted(chunks.items()))


def hints(t, n, k):
    if n in (5, 6) and k == "slides":
        if n == 5:
            t = "1." + t.replace(
                "\n[操作步骤]\n步骤1:选中标题幻灯片", "\n2.(1)[操作步骤]\n步骤1:选中标题幻灯片"
            )
        pat = r"(?m)^(\d+)\.\s*\(1\)\s*.?操作步骤.?"
    else:
        pat = r"[(（](\d{1,2})[)）][ \t]*[\[【]?(?:步骤操作|操作步骤|文字解析)[】\]]?"
    found = list(re.finditer(pat, t))
    items = {}
    for j, m in enumerate(found):
        no = int(m[1])
        assert no not in items, (n, k, no)
        items[no] = tidy(t[m.end() : found[j + 1].start() if j + 1 < len(found) else None])
    return items


# Locations within the supported task books. The figures stay in the local export.
FIGURES = {
    1: [("sheet", 7)],
    3: [("slides", 5), ("slides", 10)],
    5: [("word", 6)],
    6: [("word", 8)],
    7: [("slides", 10), ("slides", 11)],
    8: [("word", 5), ("word", 6), ("word", 8)],
    11: [("word", 4)],
    12: [("word", 3), ("word", 4), ("word", 7), ("slides", 7), ("slides", 8)],
    13: [("word", 5)],
    14: [("word", 3), ("slides", 2), ("slides", 7)],
}


def figures(p, n, encode):
    if n not in FIGURES:
        return {}
    if p.suffix.lower() == ".docx":
        with zipfile.ZipFile(p) as z:
            name = "word/media/image1.png"
            assert z.getinfo(name).file_size < 2 * 1024**2
            with Image.open(io.BytesIO(z.read(name))) as pic:
                return {FIGURES[n][0]: encode(pic)}
    output = []
    with pdf.open(p) as doc:
        for pg in doc:
            for x in pg.get_image_info():
                a, b, c, d = x["bbox"]
                if c - a < 49:
                    continue
                size = min(2.5, 1400 / max(c - a, d - b))
                pix = pg.get_pixmap(clip=pdf.Rect(a, b, c, d), matrix=pdf.Matrix(size, size), alpha=False)
                output.append(encode(Image.frombytes("RGB", (pix.width, pix.height), pix.samples)))
    return dict(zip(FIGURES[n], output, strict=True))


def operations(pairs, extras, encode):
    dirs = {i: f for i, f, *_ in pairs}
    for n, f in sorted(dirs.items()):
        guides = {}
        prompts = {}
        photos = {}
        for p in f.iterdir():
            if not p.is_file() or p.suffix.lower() not in [".docx", ".pdf"] or p.name.startswith("~$"):
                continue
            answer = "解析" in p.name
            if not answer:
                photos = figures(p, n, encode)
            for k, x in lab_parts(task_text(p, n), n, answer):
                if answer:
                    guides[k] = hints(x, n, k)
                else:
                    prompts[k] = tasks(x, n, k)
        assert len(prompts) == (2 if n == 16 else 3)
        for k, (intro, steps) in prompts.items():
            authored = n in (13, 14)
            guide = dict(zip(steps, extras[f"{n}.{k}"], strict=True)) if authored else guides[k]
            assert list(guide) == list(steps) and all(len(t) > 10 for t in guide.values())
            if (n, k) == (14, "sheet"):
                intro += "\n本地核对：原卷第 4 项后直接标为第 6 项，这里保留其编号。"
            if (n, k) == (15, "sheet"):
                intro += "\n本地核对：题面文件名与资料不一致。此套的考生文件和参考成品都使用 ET.xlsx，练习时以实际文件名为准。"
            if (n, k) == (13, "sheet"):
                intro += "\n本地核对：第 3 项中性别列对应 I2:I30，可对照表头确认。"
            rows = []
            for no, t in steps.items():
                row = [no, t, guide[no]]
                if (k, no) in photos:
                    row.append(photos.pop((k, no)))
                rows.append(row)
            yield dict(n=n, topic=k, intro=intro, authored=authored, steps=rows)
        assert not photos
