"""Regenerate the editable OOXML starters and worked examples, without WPS or Office."""

from datetime import datetime, timezone
from pathlib import Path
from io import BytesIO
import json
from decimal import Decimal, ROUND_HALF_UP
from statistics import mean, median
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from lxml import etree as ET
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH as Align
from docx.enum.table import WD_TABLE_ALIGNMENT
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
from pptx import Presentation
from pptx.util import Inches, Pt as PptPt
from pptx.dml.color import RGBColor as Color
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

ROOT = Path(__file__).resolve().parents[1]
PROJECTS = json.loads((ROOT / "src/bank/projects.json").read_text(encoding="utf-8"))
DATE = datetime(2026, 1, 1, tzinfo=timezone.utc)
STYLE = "微软雅黑"
NS = {
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
}


def stamp(file, title):
    props = file.core_properties
    props.author = "NCRE Practice"
    props.last_modified_by = "NCRE Practice"
    props.title = title
    props.comments = ""
    props.created = props.modified = DATE


def save_blob(obj, path, cache=None):
    raw = BytesIO()
    obj.save(raw)
    with ZipFile(raw) as src, ZipFile(path, "w", compression=ZIP_DEFLATED) as dst:
        for original in sorted(src.namelist()):
            content = src.read(original)
            if original == "docProps/core.xml":
                root = ET.fromstring(content)
                for name in ["created", "modified"]:
                    for item in root.findall("{*}" + name):
                        item.text = "2026-01-01T00:00:00Z"
                content = ET.tostring(
                    root, encoding="UTF-8", xml_declaration=True, standalone=True
                )
            if original == "xl/styles.xml":
                # Preserve the element order that Office uses when writing font records.
                root = ET.fromstring(content)
                order = "b i strike condense extend outline shadow u vertAlign sz color name family charset scheme".split()
                for font in root.findall("x:fonts/x:font", NS):
                    font[:] = sorted(font, key=lambda f: order.index(ET.QName(f.tag).localname))
                content = ET.tostring(
                    root, encoding="UTF-8", xml_declaration=True, standalone=True
                )
            if original == "xl/worksheets/sheet1.xml" and cache:
                root = ET.fromstring(content)
                for cell in root.findall(".//x:c", NS):
                    ref = cell.get("r")
                    if ref not in cache:
                        continue
                    val = cache[ref]
                    assert cell.find("x:f", NS) is not None
                    if isinstance(val, str):
                        cell.set("t", "str")
                    cell.find("x:v", NS).text = str(val)
                content = ET.tostring(
                    root, encoding="UTF-8", xml_declaration=True, standalone=True
                )
            entry = ZipInfo(original, (2026, 1, 1, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            dst.writestr(entry, content)


def element(tag, **props):
    e = OxmlElement("w:" + tag)
    for key, val in props.items():
        e.set(qn("w:" + key), str(val))
    return e


def word_field(p, code, text):
    p.add_run()._r.append(element("fldChar", fldCharType="begin"))
    field = element("instrText")
    field.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    field.text = " " + code + " "
    p.add_run()._r.append(field)
    p.add_run()._r.append(element("fldChar", fldCharType="separate"))
    p.add_run(text)
    p.add_run()._r.append(element("fldChar", fldCharType="end"))


def word(no, p, done, path):
    d = Document()
    stamp(d, p["word"])
    s = d.sections[0]
    s.page_height, s.page_width = Cm(29.7), Cm(21)
    tb, lr = p["margin"] if done else (2.1, 2.1)
    s.top_margin = s.bottom_margin = Cm(tb)
    s.left_margin = s.right_margin = Cm(lr)
    s.header_distance = s.footer_distance = Cm(1.15)
    primary = p["accent"]
    for style_name, size, color in [("Normal", 11, "203149"), ("Heading 1", 14, primary)]:
        style = d.styles[style_name]
        style.font.name = STYLE
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor.from_string(color)
        style.element.rPr.rFonts.set(qn("w:eastAsia"), STYLE)
        style.paragraph_format.space_after = Pt(6)
        style.paragraph_format.line_spacing = 1.45
        if style_name == "Heading 1":
            style.paragraph_format.space_before = Pt(10)
            style.paragraph_format.keep_with_next = True
    title = d.add_paragraph()
    r = title.add_run(p["word"] + ("" if done else "（初稿）"))
    if done:
        title.alignment = Align.CENTER
        r.font.size = Pt(20)
        r.bold = True
        title.paragraph_format.space_after = Pt(12)
        h = s.header.paragraphs[0]
        h.style = d.styles["Normal"]
        h.alignment = Align.RIGHT
        hr = h.add_run(p["event"])
        hr.font.size = Pt(9)
        hr.font.color.rgb = RGBColor.from_string(primary)
        f = s.footer.paragraphs[0]
        f.style = d.styles["Normal"]
        f.alignment = Align.CENTER
        word_field(f, "PAGE", "1")
        if no in (3, 6):
            toc = d.add_paragraph()
            word_field(
                toc, r'TOC \o "1-1" \h \z', "    ·    ".join(t + "   1" for t, _ in p["sections"])
            )
            d.settings.element.insert_element_before(
                element("updateFields", val="true"), "w:compat"
            )
    for j, (head, body) in enumerate(p["sections"]):
        title = d.add_paragraph(head, style="Heading 1" if done else "Normal")
        if done:
            title.paragraph_format.keep_with_next = True
            if no == 5 and j == 2:
                title.paragraph_format.page_break_before = True
            body = body.replace(p["old"], p["replacement"])
        par = d.add_paragraph(body)
        if done:
            par.alignment = Align.JUSTIFY
            par.paragraph_format.space_after = Pt(6)
            par.paragraph_format.line_spacing = 1.5
            if no in (1, 4):
                indent = element("ind", firstLineChars="200", firstLine=440)
                par._p.get_or_add_pPr().insert_element_before(indent, "w:jc")
    if done and no == 3:
        par = d.add_paragraph("表 1  分区清单")
        par.alignment = Align.CENTER
        par.paragraph_format.keep_with_next = True
    table = d.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    if done:
        table.rows[0]._tr.get_or_add_trPr().append(element("tblHeader", val="on"))
    for i, row in enumerate(p["table"]):
        for j, txt in enumerate(row):
            cell = table.cell(i, j)
            par = cell.paragraphs[0]
            par.paragraph_format.space_before = Pt(3)
            par.paragraph_format.space_after = Pt(3)
            run = par.add_run(txt)
            if done:
                par.alignment = Align.CENTER
                if i == 0:
                    run.bold = True
                    run.font.color.rgb = RGBColor.from_string(primary)
                    cell._tc.get_or_add_tcPr().append(element("shd", val="clear", fill="EAF1F4"))
    save_blob(d, path)


def rnd(value, n):
    return float(Decimal(str(value)).quantize(Decimal(1).scaleb(-n), rounding=ROUND_HALF_UP))


def calculate(no, p):
    # Independent control values are also cached for viewers that do not evaluate formulas.
    items = p["data"]
    a, b, c = [row[1] for row in p["params"]]
    f = []
    g = []
    for name, group, d, e in items:
        if no == 1:
            val = rnd(Decimal(str(d)) * Decimal(str(e)) * (1 - Decimal(str(a))), 2)
            label = "重点" if val >= b else "常规"
        elif no == 2:
            val = mean([d, e])
            label = "正常" if a <= val <= b else "复测"
        elif no == 3:
            val = dict(p["params"])[group]
            label = d * e * val
        elif no == 4:
            val = d + e
            label = 0
        elif no == 5:
            val = e / d if d else 0
            label = d - e
        else:
            val = rnd(d * a + e * b, 1)
            label = "通过" if val >= c else "补练"
        f.append(val)
        g.append(label)
    if no == 1:
        stats = [
            rnd(sum(f), 2),
            rnd(sum(v for v, it in zip(f, items) if it[1] == c), 2),
            g.count("重点"),
        ]
    elif no == 2:
        stats = [max(f), min(f), mean(v for v, it in zip(f, items) if it[1] == c)]
    elif no == 3:
        stats = [sum(g), sum(v for v, it in zip(g, items) if it[1] == "B"), max(g)]
    elif no == 4:
        g = [1 + sum(x > v for x in f) for v in f]
        stats = [
            sum(v for v, it in zip(f, items) if it[:2] == [a, b]),
            sum(v >= c for v in f),
            median(f),
        ]
    elif no == 5:
        stats = [
            sum(i[3] for i in items) / sum(i[2] for i in items),
            sum(it[1] == a and v >= b for v, it in zip(f, items)),
            sum(g),
        ]
    else:
        stats = [mean(f), items[f.index(max(f))][0], g.count("通过")]
    return {k + str(i): v for k, vals in zip("FGJ", [f, g, stats]) for i, v in enumerate(vals, 2)}


def sheet(no, p, done, path):
    from openpyxl.formula.translate import Translator

    wb = Workbook()
    wb.properties.creator = wb.properties.lastModifiedBy = "NCRE Practice"
    wb.properties.title = p["name"]
    wb.properties.created = DATE
    ws = wb.active
    ws.title = "明细"
    source = wb.create_sheet("参数")
    source.append(["项目", "值"])
    for row in p["params"]:
        source.append(row)
    ws.append(p["headers"] + [None, "汇总项", "结果"])
    for n, row in enumerate(p["data"], 1):
        ws.append([f"{no:02d}-{n:02d}"] + row)
    for n, label in enumerate(p["metrics"], 2):
        ws.cell(n, 9, label)
    if done:
        for col, formula in zip("FG", p["fx"]):
            t = Translator("=" + formula, origin=col + "2")
            for num in range(2, 14):
                ws[col + str(num)] = t.translate_formula(col + str(num))
        for i, formula in enumerate(p["fx"][2:], 2):
            ws["J" + str(i)] = "=" + formula
        for row in range(2, 14):
            ws[f"F{row}"].number_format = {5: "0.00%", 6: "0.0"}.get(no, "0.00")
        formats = [
            ["0.00", "0.00", "0"],
            ["0.00"] * 3,
            ["0.00"] * 3,
            ["0.00", "0", "0.00"],
            ["0.00%", "0", "0"],
            ["0.00", "General", "0"],
        ]
        for row, fmt in enumerate(formats[no - 1], 2):
            ws[f"J{row}"].number_format = fmt
        if no == 1:
            ws.auto_filter.ref = "A1:G13"
        elif no == 2:
            ws.freeze_panes = "A2"
        elif no == 3:
            dv = DataValidation(
                type="list", formula1='"A,B,C"', allow_blank=False, showErrorMessage=True
            )
            ws.add_data_validation(dv)
            dv.add("C2:C13")
        elif no == 5:
            ws.freeze_panes = "B2"
        else:
            ws.conditional_formatting.add(
                "F2:F13",
                CellIsRule(
                    operator="greaterThanOrEqual" if no == 4 else "lessThan",
                    formula=["20" if no == 4 else "60"],
                    fill=PatternFill("solid", fgColor="FFDEF4DE" if no == 4 else "FFFFD9CC"),
                ),
            )
        chart = BarChart()
        chart.type = "col"
        chart.grouping = "clustered"
        chart.overlap = 0
        col = 7 if no == 3 else 6
        chart.title = p["headers"][col - 1] + "对比"
        chart.add_data(Reference(ws, min_col=col, min_row=1, max_row=13), titles_from_data=True)
        chart.set_categories(Reference(ws, min_col=2, min_row=2, max_row=13))
        chart.series[0].graphicalProperties.solidFill = p["accent"]
        chart.legend = None
        chart.height = 8
        chart.width = 24
        ws.add_chart(chart, "A16")
    for w, widths in [(ws, [14, 16, 16, 14, 14, 17, 17, 3, 20, 19]), (source, [24, 22])]:
        w.sheet_view.showGridLines = False
        w.sheet_properties.pageSetUpPr.fitToPage = True
        w.page_setup.fitToWidth = 1
        w.page_setup.fitToHeight = 1
        w.page_setup.orientation = "landscape"
        for idx, width in enumerate(widths, 1):
            w.column_dimensions[get_column_letter(idx)].width = width
        for row in w:
            for cell in row:
                i = cell.row
                j = cell.column
                if w == ws and (j == 8 or (j > 8 and i > 4)):
                    continue
                first = i == 1
                target = w == ws and j in (6, 7, 10) and not first
                cell.font = Font(
                    name=STYLE,
                    size=11,
                    bold=first or j == 10,
                    color="FFFFFFFF" if first else "FF1C3049",
                )
                cell.alignment = Alignment(horizontal="center", vertical="center")
                bg = (
                    p["accent"]
                    if first
                    else (
                        ("E1F2EB" if done else "FFF1D5")
                        if target
                        else ("F0F5FA" if i % 2 == 0 else "F8FBFD")
                    )
                )
                cell.fill = PatternFill("solid", fgColor="FF" + bg)
            w.row_dimensions[row[0].row].height = 28 if row[0].row == 1 else 23
    save_blob(wb, path, calculate(no, p) if done else None)


def appear_on_click(target):
    """One click group exposes the body shape on the third slide."""
    return ET.fromstring(
        f"""<p:timing xmlns:p="{NS['p']}">
      <p:tnLst><p:par>
        <p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">
          <p:childTnLst><p:seq concurrent="1" nextAc="seek">
            <p:cTn id="2" dur="indefinite" nodeType="mainSeq">
              <p:childTnLst><p:par><p:cTn id="3" fill="hold">
                <p:stCondLst><p:cond delay="indefinite"/></p:stCondLst>
                <p:childTnLst><p:par><p:cTn id="4" fill="hold">
                  <p:stCondLst><p:cond delay="0"/></p:stCondLst>
                  <p:childTnLst><p:par>
                    <p:cTn id="5" presetID="1" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect">
                      <p:stCondLst><p:cond delay="0"/></p:stCondLst>
                      <p:childTnLst><p:set>
                        <p:cBhvr>
                          <p:cTn id="6" dur="1" fill="hold">
                            <p:stCondLst><p:cond delay="0"/></p:stCondLst>
                          </p:cTn>
                          <p:tgtEl><p:spTgt spid="{target}"/></p:tgtEl>
                          <p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst>
                        </p:cBhvr>
                        <p:to><p:strVal val="visible"/></p:to>
                      </p:set></p:childTnLst>
                    </p:cTn>
                  </p:par></p:childTnLst>
                </p:cTn></p:par></p:childTnLst>
              </p:cTn></p:par></p:childTnLst>
            </p:cTn>
            <p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>
            <p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>
          </p:seq></p:childTnLst>
        </p:cTn>
      </p:par></p:tnLst>
      <p:bldLst><p:bldP spid="{target}" grpId="0"/></p:bldLst>
    </p:timing>""",
        parser=ET.XMLParser(remove_blank_text=True),
    )


def slides(no, p, done, path):
    deck = Presentation()
    deck.slide_width, deck.slide_height = Inches(13.33333), Inches(7.5)
    stamp(deck, p["slide"])
    accent = p["accent"]

    def box(slide, x, y, w, h, color, shape=MSO_SHAPE.RECTANGLE):
        s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
        s.fill.solid()
        s.fill.fore_color.rgb = Color.from_string(color)
        s.line.fill.background()
        s.shadow.inherit = False
        return s

    def label(slide, x, y, w, h, value, size, bold=False, fg="132C46", is_title=False, bg=None):
        if is_title:
            s = slide.shapes.title
            s.left, s.top, s.width, s.height = map(Inches, (x, y, w, h))
        elif bg:
            s = box(slide, x, y, w, h, bg, MSO_SHAPE.ROUNDED_RECTANGLE)
        else:
            s = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = s.text_frame
        tf.clear()
        tf.word_wrap = True
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        tf.margin_left = tf.margin_right = Inches(0.05)
        pr = tf.paragraphs[0]
        pr.alignment = PP_ALIGN.CENTER if bg else PP_ALIGN.LEFT
        pr.line_spacing = 1.18
        r = pr.add_run()
        r.text = value
        r.font.name = STYLE
        r.font.bold = bold
        r.font.size = PptPt(size)
        r.font.color.rgb = Color.from_string(fg)
        return s

    def base():
        slide = deck.slides.add_slide(deck.slide_layouts[5])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = Color.from_string("F6F8FB")
        box(slide, 0, 0, 0.14, 7.5, accent)
        label(slide, 0.9, 0.45, 8, 0.6, p["event"], 15, True, accent)
        return slide

    def cover(text):
        slide = base()
        for j, color in enumerate(["E1E9F1", "C2D1E0", accent]):
            box(
                slide,
                10.05 - j * 0.55,
                2.32 + j * 0.52,
                2.1,
                2.1,
                color,
                MSO_SHAPE.ROUNDED_RECTANGLE,
            )
        label(slide, 0.9, 2.05, 7.85, 2.3, text, 35, True, is_title=True)
        label(
            slide,
            0.9,
            5.65,
            8,
            0.5,
            p["name"] + "  /  " + ("分享交流" if done else "内容提要"),
            16,
            fg=accent,
        )
        return slide

    cover(p["slide"] + ("" if done else "（草稿）"))
    link = None
    for j, idx in enumerate([0, 1, 2] if done else [1, 0, 2]):
        title, body = p["sections"][idx]
        slide = base()
        label(slide, 0.9, 1.2, 10.6, 1.05, title, 32 if done else 29, done, is_title=True)
        box(slide, 0.95, 2.58, 1.15, 0.075, accent)
        narrow = done and j == 0 and no in (2, 4)
        paragraph = label(
            slide,
            0.9 if done else 1.2,
            2.9,
            7.6 if narrow else 11.2,
            2.9,
            body.replace(p["old"], p["replacement"]),
            20 if done else 19,
        )
        if done and j == 1:
            animated_id = paragraph.shape_id
        label(slide, 0.9, 6.35, 6, 0.55, p["name"], 13, fg=accent)
        if done and j == 0:
            slide.notes_slide.notes_text_frame.text = p["note"]
            if no == 2:
                label(slide, 9, 3.48, 3, 1.15, "复测优先", 20, True, "FFFFFF", bg=accent)
            elif no == 4:
                table = slide.shapes.add_table(
                    3, 2, Inches(9), Inches(3.1), Inches(3.2), Inches(2)
                ).table
                for r, row in enumerate([["岗位", "班次"], ["导览", "18"], ["登记", "12"]]):
                    for c, v in enumerate(row):
                        cell = table.cell(r, c)
                        cell.text = v
                        cell.fill.solid()
                        cell.fill.fore_color.rgb = Color.from_string(
                            accent if r == 0 else "E5EAF3"
                        )
                        pr = cell.text_frame.paragraphs[0]
                        pr.font.size = PptPt(16)
                        pr.font.color.rgb = Color.from_string("FFFFFF" if r == 0 else "132C46")
            elif no == 6:
                link = label(slide, 9.5, 6.08, 2.7, 0.7, "查看结语", 15, True, "FFFFFF", bg=accent)
    if done:
        end = cover(p["last"])
        if link is not None:
            link.click_action.target_slide = end
        for j, slide in enumerate(deck.slides):
            if j:
                tx = ET.fromstring(
                    '<p:transition xmlns:p="' + NS["p"] + '" spd="med"><p:fade/></p:transition>'
                )
                slide._element.append(tx)
                if j == 2:
                    slide._element.append(appear_on_click(animated_id))
    save_blob(deck, path)


if __name__ == "__main__":
    for no, p in enumerate(PROJECTS, 1):
        dest = ROOT / "materials" / f"{no:02d}"
        dest.mkdir(parents=True, exist_ok=True)
        for saver, ext in [(word, "docx"), (sheet, "xlsx"), (slides, "pptx")]:
            for done in [False, True]:
                saver(no, p, done, dest / (("example." if done else "start.") + ext))
        print(no, p["name"], list(calculate(no, p).values())[-3:])
