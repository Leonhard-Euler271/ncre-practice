"""Build a private reference reader. Only original study text and PNGs are used, never macros or active document content."""

from html import escape
import io
import json
from pathlib import Path
import re
from urllib.parse import quote
from xml.etree import ElementTree
import zipfile
import pymupdf as pdf

TOPICS = ["digital", "arm", "hardware", "os", "tools"]
LABELS = ["系统与数字媒体", "ARM 处理器", "硬件与接口", "嵌入式软件", "开发与调试"]


def local_chapters(archive, folder):
    images = folder / "章节插图"
    if images.is_symlink() or images.resolve().parent != folder:
        raise ValueError("章节插图输出目录异常。")
    images.mkdir(exist_ok=True)
    w = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    embed = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"
    part = next(i for i in archive.infolist() if i.filename.endswith(".docx") and "关键内容" in i.filename)
    assert part.file_size <= 150 * 1024**2
    with zipfile.ZipFile(io.BytesIO(archive.read(part))) as z:
        assert sum(i.file_size for i in z.infolist()) <= 220 * 1024**2
        relationships = ElementTree.fromstring(z.read("word/_rels/document.xml.rels"))
        refs = {
            node.attrib["Id"]: node.attrib["Target"]
            for node in relationships
            if re.fullmatch(r"media/image[0-9]+\.png", node.get("Target", ""))
            and "TargetMode" not in node.attrib
        }
        doc = ElementTree.fromstring(z.read("word/document.xml"))
        chapter = serial = 0
        sections = []
        for para in doc.iter(w + "p"):
            sty = para.find(w + "pPr/" + w + "pStyle")
            level = sty.get(w + "val") if sty is not None else None
            s = "".join(t.text or "" for t in para.iter(w + "t")).strip()
            if level == "1":
                chapter += 1
            elif level == "2":
                title = (
                    re.sub(r"^[- \t]+|[：:]+$", "", s)
                    .replace("支持的的", "支持的")
                    .replace("的的软件", "的软件")
                    .replace("4中产品", "4 种产品")
                )
                sections.append(dict(chapter=chapter, title=title, content=[], figures=0))
            elif s and sections:
                tag = "h3" if level == "3" else "h4" if level in ("4", "5", "6") else "p"
                sections[-1]["content"].append(f"<{tag}>{escape(s)}</{tag}>")
            for node in para.findall(".//{*}blip"):
                key = "word/" + refs[node.attrib[embed]]
                part = z.getinfo(key)
                assert 0 < part.file_size <= 4 * 1024**2
                data = z.read(part)
                assert data.startswith(b"\x89PNG\r\n\x1a\n")
                serial += 1
                name = str(serial).zfill(3) + ".png"
                dest = images / name
                if dest.is_symlink() or dest.resolve().parent != images:
                    raise ValueError("章节插图路径异常。")
                if not dest.is_file() or dest.read_bytes() != data:
                    dest.write_bytes(data)
                src = quote("章节插图/" + name)
                alt = escape(sections[-1]["title"]) + " · 插图 " + str(serial)
                sections[-1]["content"].append(
                    f'<a class="image" href="{src}" rel="noopener" target="_blank"><img src="{src}" alt="{alt}" loading="lazy" decoding="async"></a>'
                )
                sections[-1]["figures"] += 1
    assert (chapter, len(sections), serial) == (5, 67, 426)
    return sections, serial


def page_links(source, root):
    labels = json.loads((root / "page-topics.json").read_text("utf8"))
    wps = source / "R2"
    lists = []
    for i, (name, topic) in enumerate(
        [
            ("文字清单", "word"),
            ("表格清单", "sheet"),
            ("函数清单", "sheet"),
            ("演示清单", "slides"),
            ("三级笔记", "embedded"),
        ]
    ):
        path = next(wps.glob(f"【03*/0{i+1}*.pdf")) if i < 4 else next((source / "R3").glob("*.pdf"))
        start = 3 if i < 4 else 1
        with pdf.open(path) as doc:
            assert doc.page_count == len(labels[i]) + start - 1
            for j, t in enumerate(labels[i]):
                page = start + j
                index = " ".join(doc[page - 1].get_text().split()) if i == 4 else ""
                lists.append((topic, name, page, t, path, index))
    handbook = next(wps.glob("【03*/*手册.pdf"))
    with pdf.open(handbook) as doc:
        for depth, title, page in doc.get_toc():
            if depth != 2 or page < 6:
                continue
            assert page <= len(doc)
            title = re.sub(r"^\d+[.、]\s*|考点汇总$", "", title.strip())
            topic = "word" if page < 18 else "sheet" if page < 30 else "slides"
            lists.append((topic, "速查手册", page, title, handbook, ""))
    return lists


def study_index(source, folder, appname, archive):
    root = Path(__file__).resolve().parent
    chapters, count = local_chapters(archive, folder)
    links = page_links(source, root)
    doc = (root / "study-index.html").read_text("utf8")

    def practice(code):
        return '<a class="go" href="' + quote(appname) + "#study/" + code + '">专题练习 →</a>'

    rows = []
    for topic, group, page, title, path, keywords in links:
        url = path.resolve().as_uri() + "#page=" + str(page)
        go = practice(topic) if topic != "embedded" else ""
        rows.append(
            f'<article data-topic="{topic}" data-search="{escape(keywords)}"><div class="row"><a class="ref" href="{escape(url)}" target="_blank" rel="noopener"><small>{group} · P{page}</small><b>{escape(title)}</b></a>{go}</div></article>'
        )
    for j, section in enumerate(chapters):
        i = section["chapter"] - 1
        figures = section["figures"]
        n = TOPICS[i]
        title = escape(section["title"])
        rows.append(
            f'<article data-topic="{n}" id="item{j+1}"><details><summary><small>第 {i+1} 章 · {LABELS[i]}　{figures} 图</small><b>{title}</b></summary><div class="body">{practice(n)}'
            + "".join(section["content"])
            + "</div></details></article>"
        )
    result = (
        doc.replace("@@APP@@", quote(appname))
        .replace("@@REFS@@", str(len(links)))
        .replace("@@CONTENT@@", "".join(rows))
    )
    (folder / "考点速查.html").write_text(result, "utf8")
    return {"pdfLinks": len(links), "docSections": len(chapters), "docFigures": count}
