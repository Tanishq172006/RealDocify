# main.py
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware

import fitz  # PyMuPDF
import tempfile, os, re, json
from typing import List, Tuple, Dict
from html import escape
from PIL import Image

from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import portrait
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics

app = FastAPI(title="DocStyler PDF Formatter")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Try register Times New Roman (common locations). If found register and use it.
def try_register_times() -> str | None:
    candidates = [
        r"C:\Windows\Fonts\times.ttf",
        r"C:\Windows\Fonts\timesnewromanpsmt.ttf",
        r"C:\Windows\Fonts\Times New Roman.ttf",
        "/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman.ttf",
        "/usr/share/fonts/truetype/msttcorefonts/times.ttf",
        "/Library/Fonts/Times New Roman.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                pdfmetrics.registerFont(TTFont("TimesNewRoman", p))
                return "TimesNewRoman"
            except Exception:
                continue
    return None

FALLBACK_TTF = try_register_times()
DEFAULT_FONT = FALLBACK_TTF or "Helvetica"

SECTION_HEADER_RE = re.compile(
    r'^\s*(AIM|OBJECTIVE|THEORY|PROCEDURE|METHOD|RESULTS?|RESULT|ANS(WER)?|CONCLUSION|OBSERVATION|DISCUSSION)\b[:\-\s]*',
    re.I
)

def safe_remove(paths: List[str]):
    for p in paths:
        try:
            if p and os.path.exists(p):
                os.remove(p)
        except Exception:
            pass

def parse_source_for_words_and_format(src_doc: fitz.Document) -> Tuple[List[str], set, set]:
    """
    Extract source words in reading order. Also detect bold and underline words
    based on span attributes in source (so we can apply them when rendering).
    """
    words: List[str] = []
    bold_words = set()
    underline_words = set()

    for pageno in range(len(src_doc)):
        page = src_doc[pageno]
        d = page.get_text("dict")
        blocks = d.get("blocks", [])
        for block in blocks:
            if block.get("type", 0) != 0:  # skip image blocks for words
                continue
            for line in block.get("lines", []):
                # collect spans for formatting
                for span in line.get("spans", []):
                    text = span.get("text", "")
                    if not text.strip():
                        continue
                    # split words while keeping punctuation attached to each word for output
                    span_words = text.strip().split()
                    # detect bold by font name heuristics
                    fname = span.get("font", "") or ""
                    is_bold = "bold" in fname.lower() or "bd" in fname.lower() or "black" in fname.lower()
                    # detect underline via flags (PyMuPDF flags bit 2 is underline)
                    flags = span.get("flags", 0)
                    is_underline = bool(flags & 2) if isinstance(flags, int) else False
                    for w in span_words:
                        clean = re.sub(r'[^\w]', '', w)
                        words.append(w)
                        if is_bold and clean:
                            bold_words.add(clean)
                        if is_underline and clean:
                            underline_words.add(clean)
    return words, bold_words, underline_words

def parse_reference_blocks(ref_page: fitz.Page) -> List[Dict]:
    """
    Return a list of blocks from reference page dict.
    Keeps bbox and lines/spans (so we know which blocks are text or images).
    """
    d = ref_page.get_text("dict")
    blocks = d.get("blocks", [])
    # sort top->bottom
    blocks_sorted = sorted(blocks, key=lambda b: (b.get("bbox", [0,0,0,0])[1], b.get("bbox", [0,0,0,0])[0]))
    return blocks_sorted

def block_text_wordcount(block: Dict) -> int:
    txt = []
    for line in block.get("lines", []):
        for span in line.get("spans", []):
            txt.append(span.get("text",""))
    joined = " ".join(txt)
    return len(joined.split())

def mark_text_with_format(snippet: str, bold_words:set, underline_words:set) -> str:
    tokens = snippet.split()
    out = []
    for tok in tokens:
        clean = re.sub(r'[^\w]', '', tok)
        t = escape(tok)
        if clean and clean in bold_words:
            t = f"<b>{t}</b>"
        if clean and clean in underline_words:
            t = f"<u>{t}</u>"
        out.append(t)
    return " ".join(out)

@app.get("/")
def root():
    return {"message": "✅ FastAPI PDF Styling backend is running on port 8000!"}

@app.post("/process-pdf-style/")
async def process_pdf_style(
    source_pdf: UploadFile = File(...),
    reference_pdf: UploadFile = File(None),
    manual_style: str = Form(None)
):
    tmp_paths = []
    try:
        # save uploaded files
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as s:
            s.write(await source_pdf.read())
            src_path = s.name
            tmp_paths.append(src_path)

        ref_path = None
        if reference_pdf:
            with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as r:
                r.write(await reference_pdf.read())
                ref_path = r.name
                tmp_paths.append(ref_path)

        # parse manual style override
        ms = {}
        if manual_style:
            try:
                ms = json.loads(manual_style)
            except Exception:
                return JSONResponse(status_code=400, content={"error": "manual_style must be valid JSON"})

        # open documents
        src_doc = fitz.open(src_path)
        ref_doc = fitz.open(ref_path) if ref_path else None

        # extract source words + bold/underline detection
        src_words, bold_words, underline_words = parse_source_for_words_and_format(src_doc)
        # pointer into source words when mapping into reference blocks
        ptr = 0

        # extract images from source (in reading order)
        source_images = []
        for pageno in range(len(src_doc)):
            page = src_doc[pageno]
            try:
                imgs = page.get_images(full=True)
            except Exception:
                imgs = page.get_images()
            for img in imgs:
                xref = img[0]
                try:
                    base = src_doc.extract_image(xref)
                except Exception:
                    # try page-level extract
                    try:
                        base = page.extract_image(xref)
                    except Exception:
                        continue
                b = base.get("image")
                ext = base.get("ext", "png")
                tmp = tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}")
                tmp.write(b)
                tmp.flush()
                tmp.close()
                source_images.append(tmp.name)
                tmp_paths.append(tmp.name)

        # prepare output path
        out_tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
        out_path = out_tmp.name
        out_tmp.close()
        tmp_paths.append(out_path)

        # create canvas; we'll set page size per page
        c = canvas.Canvas(out_path, pagesize=portrait((612,792)))

        # style defaults
        default_font_size = float(ms.get("font_size", 12))
        line_spacing = float(ms.get("line_spacing", 1.5))
        justification = ms.get("justification", "justify")
        alignment = TA_JUSTIFY if justification == "justify" else TA_LEFT
        fontname = FALLBACK_TTF or "Helvetica"

        # iterate pages according to reference page count or source page count
        page_count = len(ref_doc) if ref_doc else len(src_doc)
        # function to get page dimensions
        def get_page_dims(idx:int) -> Tuple[float,float]:
            if ref_doc:
                ridx = idx if idx < len(ref_doc) else len(ref_doc)-1
                r = ref_doc[ridx].rect
                return r.width, r.height
            else:
                sidx = idx if idx < len(src_doc) else len(src_doc)-1
                r = src_doc[sidx].rect
                return r.width, r.height

        margin = 0.7 * inch

        for page_idx in range(page_count):
            # determine page size and set
            page_w, page_h = get_page_dims(page_idx)
            c.setPageSize((page_w, page_h))
            x_left = margin
            y_top = page_h - margin

            # get reference blocks for this page
            ref_page = ref_doc[page_idx] if (ref_doc and page_idx < len(ref_doc)) else None
            ref_blocks = []
            if ref_page:
                ref_blocks = parse_reference_blocks(ref_page)
            else:
                # if no reference, create one text block the size of the page
                ref_blocks = [{"bbox":[margin, margin, page_w - margin, page_h - margin], "lines":[{"spans":[{"text":"","font":fontname,"size":default_font_size}]}]}]

            # track area consumed on this page (so we don't overlap)
            # we will render block by block, inside that block's bbox, so overlap should not occur
            for block in ref_blocks:
                bbox = block.get("bbox", [margin, margin, page_w - margin, page_h - margin])
                x0, y0, x1, y1 = bbox
                block_w = x1 - x0
                block_h = y1 - y0
                # coordinate conversion: ref coords are top-left (y0 smaller near top). ReportLab uses bottom-left.
                draw_x = x0
                block_top_y = page_h - y0  # top of block (reportlab)
                block_bottom_y = page_h - y1

                # Decide if this is an image block. Many reference PDFs mark images as type==1 or block may include 'image' key.
                is_image_block = (block.get("type", 0) == 1) or any(k.startswith("image") for k in block.keys())

                if is_image_block:
                    # place next source image into this block (if available)
                    if source_images:
                        img_path = source_images.pop(0)
                        try:
                            with Image.open(img_path) as im:
                                iw, ih = im.size
                            # scale to fit block width
                            max_w = block_w
                            scale = min(1.0, max_w / iw)
                            draw_w = iw * scale
                            draw_h = ih * scale
                            # center horizontally in block
                            px = draw_x
                            py = block_bottom_y
                            # ensure py + draw_h <= block_top_y
                            if py + draw_h > block_top_y:
                                # if image too tall for block, scale down more
                                extra_scale = (block_top_y - py) / draw_h if (block_top_y - py) > 10 else 0.5
                                draw_h *= extra_scale
                                draw_w *= extra_scale
                            # if not enough vertical space on page, start a new page
                            if block_bottom_y < margin:
                                c.showPage()
                                c.setPageSize((page_w, page_h))
                                block_top_y = page_h - y0
                                block_bottom_y = page_h - y1
                            c.drawImage(img_path, px, block_bottom_y, width=draw_w, height=draw_h, preserveAspectRatio=True, mask="auto")
                        except Exception as e:
                            # if draw fails, skip gracefully
                            print("Image draw error:", e)
                    continue  # move to next block

                # For text blocks: compute approximate number of words in ref block and pull that many words from source
                ref_wordcount = block_text_wordcount(block)
                # If ref_wordcount is zero, assume a small chunk
                n = max(1, ref_wordcount)
                # But don't exceed available source words
                n = min(n, max(1, len(src_words) - ptr))
                if ptr >= len(src_words):
                    snippet = ""
                else:
                    snippet = " ".join(src_words[ptr:ptr + n])
                    ptr += n

                if not snippet.strip():
                    continue

                # mark bold/underline from source detection
                snippet_html = mark_text_with_format(snippet, bold_words, underline_words)

                # Build paragraph style using reference block average size or manual style override
                # calculate avg size in block spans if available
                avg_size = None
                sizes = []
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        s = span.get("size")
                        if s:
                            try:
                                sizes.append(float(s))
                            except Exception:
                                pass
                if sizes:
                    avg_size = sum(sizes)/len(sizes)
                used_size = float(ms.get("font_size", avg_size or default_font_size))
                leading = used_size * line_spacing

                pstyle = ParagraphStyle(
                    name="block",
                    fontName=fontname,
                    fontSize=used_size,
                    leading=leading,
                    alignment=alignment,
                    spaceBefore=0,
                    spaceAfter=4,
                )

                para = Paragraph(snippet_html, pstyle)

                # available width and height
                max_w = block_w
                max_h = block_h
                w_wrap, h_wrap = para.wrap(max_w, max_h)
                if h_wrap > max_h:
                    # if it doesn't fit, allow it to spill to following pages by splitting into sub-paragraphs
                    # simplest approach: reduce chunk size and push remainder to subsequent blocks/pages
                    # Put as much as fits and push remaining words back (decrement ptr).
                    # We do a quick binary-like shrink: try halving until fits
                    # revert ptr by n and re-chunk
                    ptr -= n
                    # shrink trial
                    low = 1
                    high = n
                    fit_count = 1
                    while low <= high:
                        mid = (low + high) // 2
                        trial_snippet = " ".join(src_words[ptr:ptr + mid])
                        trial_html = mark_text_with_format(trial_snippet, bold_words, underline_words)
                        para_trial = Paragraph(trial_html, pstyle)
                        w_t, h_t = para_trial.wrap(max_w, max_h)
                        if h_t <= max_h:
                            fit_count = mid
                            low = mid + 1
                        else:
                            high = mid - 1
                    # now take fit_count words
                    snippet_fit = " ".join(src_words[ptr:ptr + fit_count])
                    ptr += fit_count
                    snippet_html = mark_text_with_format(snippet_fit, bold_words, underline_words)
                    para = Paragraph(snippet_html, pstyle)
                    w_wrap, h_wrap = para.wrap(max_w, max_h)
                    # any remainder will be processed by following blocks/pages

                # draw paragraph inside block: compute draw_y (bottom-left)
                draw_y = block_top_y - h_wrap
                if draw_y < block_bottom_y:
                    # if doesn't fit in block vertically, move to new page and draw at top of new page
                    c.showPage()
                    c.setPageSize((page_w, page_h))
                    # On new page, place paragraph at top margin
                    block_top_y = page_h - margin
                    draw_y = block_top_y - h_wrap
                try:
                    para.drawOn(c, draw_x, draw_y)
                except Exception as e:
                    # fallback to drawString if paragraph fails
                    try:
                        c.setFont(fontname, used_size)
                        c.drawString(draw_x, draw_y, re.sub(r'<[^>]+>', '', snippet_html))
                    except Exception:
                        print("Crash drawing text fallback:", e)

            # finish page
            c.showPage()

        # finish canvas
        c.save()
        src_doc.close()
        if ref_doc:
            ref_doc.close()

        # NOTE: do not delete out_path here. Return it directly to avoid Windows file locking issues.
        return FileResponse(out_path, media_type="application/pdf", filename="styled_output.pdf")

    except Exception as e:
        import traceback
        traceback.print_exc()
        safe_remove(tmp_paths)
        return JSONResponse(status_code=500, content={"error": str(e)})
