"""Build the PWA into app/ from the Markdown chapters in content/.

Usage:  python scripts/build.py
Needs:  pip install -r requirements.txt
"""
import glob, hashlib, html, json, os, re, shutil
import markdown
from pygments.formatters import HtmlFormatter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
OUT = os.path.join(ROOT, "app")

# start from a clean app/ folder, then copy the static files (HTML shell, CSS, JS, fonts, icons)
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, "static"), OUT)
os.makedirs(os.path.join(OUT, "chapters"), exist_ok=True)

# course structure: lines (groups of chapters) and short station names
COURSE = json.load(open(os.path.join(CONTENT, "course.json"), encoding="utf-8"))

PARTS = [(l["name"], l["color"], range(l["from"], l["to"] + 1)) for l in COURSE["lines"]]
SHORT = {int(k): v for k, v in COURSE["stations"].items()}
BOX_DEFAULT = {"analogy": "Think of it like…", "tip": "Tip", "warn": "Watch out", "key": "Key idea",
               "try": "Try it yourself", "learn": "In this chapter you'll learn", "remember": "Remember",
               "interview": "Interview question", "project": "Practice project",
               "community": "Suggested by the community"}


def slug(s):
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]


def md(text):
    return markdown.markdown(
        text,
        extensions=["fenced_code", "codehilite", "tables", "md_in_html", "attr_list", "sane_lists"],
        extension_configs={"codehilite": {"guess_lang": False, "css_class": "hl"}},
    )


def quiz_html(block):
    qs = [q.strip() for q in re.split(r"\n(?=Q: )", block.strip()) if q.strip()]
    out = ['<div class="quiz"><p class="quiz-h">Quick quiz</p>']
    for qi, q in enumerate(qs):
        lines = q.split("\n")
        question = lines[0][3:].strip()
        opts, exp, correct = [], "", 0
        for ln in lines[1:]:
            ln = ln.strip()
            if ln.startswith("- "):
                t = ln[2:]
                if t.startswith("*"):
                    correct = len(opts)
                    t = t[1:]
                opts.append(t)
            elif ln.startswith("> "):
                exp += ln[2:] + " "
        inline = lambda t: markdown.markdown(t)[3:-4]
        out.append(f'<div class="q" data-correct="{correct}"><p class="qt">{inline(question)}</p><div class="opts">')
        for i, o in enumerate(opts):
            out.append(f'<button class="opt" type="button" data-i="{i}">{inline(o)}</button>')
        out.append(f'</div><p class="exp" hidden>{inline(exp.strip())}</p></div>')
    out.append("</div>")
    return "\n".join(out)


def preprocess(src):
    # figures
    def fig(m):
        svg = open(os.path.join(CONTENT, "diagrams", m.group(1) + ".svg")).read()
        return f'\n<figure class="diagram"><div class="paper">{svg}</div><figcaption>{m.group(2)}</figcaption></figure>\n'
    src = re.sub(r"\[\[fig:([\w-]+)\|(.+?)\]\]", fig, src)
    src = re.sub(r"\[\[demo:([\w-]+)(?::([\w-]+))?\]\]",
                 lambda m: f'\n<div class="demo" data-demo="{m.group(1)}" data-arg="{m.group(2) or ""}"></div>\n', src)
    # flash-card Q&A
    def qa(m):
        out = []
        for q, a in re.findall(r"^Q: (.+?)\nA: (.+?)$", m.group(1), flags=re.M):
            il = lambda t: markdown.markdown(t)[3:-4]
            out.append(f'<details class="qa"><summary>{il(q)}</summary><p>{il(a)}</p></details>')
        return "\n<div class=\"qas\">" + "".join(out) + "</div>\n"
    src = re.sub(r":::qa\n(.*?)\n:::", qa, src, flags=re.S)
    # quizzes
    src = re.sub(r":::quiz\n(.*?)\n:::", lambda m: "\n" + quiz_html(m.group(1)) + "\n", src, flags=re.S)
    # old-style boxes from the first edition: give them a title line
    def oldbox(m):
        kind = m.group(1)
        return f'<div class="box {kind}" markdown="1">\n<p class="box-t">{BOX_DEFAULT.get(kind, "Note")}</p>\n'
    src = re.sub(r'<div class="box (\w+)" markdown="1">\n', oldbox, src)
    # boxes
    def box(m):
        kind, title, body = m.group(1), (m.group(2) or "").strip(), m.group(3)
        title = title or BOX_DEFAULT.get(kind, kind.title())
        return f'\n<div class="box {kind}" markdown="1">\n<p class="box-t">{html.escape(title)}</p>\n\n{body}\n</div>\n'
    src = re.sub(r"^:::([a-z]+)[ ]?([^\n]*)\n(.*?)\n:::$", box, src, flags=re.S | re.M)
    return src


files = sorted(glob.glob(os.path.join(CONTENT, "chapters", "*.md")))
manifest, search = [], []
for path in files:
    num = int(os.path.basename(path)[:2])
    raw = open(path, encoding="utf-8").read()
    title = raw.split("\n", 1)[0].lstrip("# ").strip()
    learn = re.search(r":::learn\n(.*?)\n:::", raw, re.S)
    learn_items = [re.sub(r"`", "", l[2:]) for l in learn.group(1).split("\n") if l.startswith("- ")] if learn else []
    body_src = raw.split("\n", 1)[1]
    words = len(raw.split())
    out = md(preprocess(body_src))
    # "- [ ] item" lists become real checkboxes (their state is saved by app.js)
    out = re.sub(r"<li>\[ \] ", '<li class="check"><input type="checkbox" aria-label="Done"> ', out)

    cid = slug(SHORT[num])
    sections = []
    def h2(m):
        inner = m.group(1)
        hid = cid + "--" + slug(inner)
        sections.append({"id": hid, "t": html.unescape(re.sub(r"<[^>]+>", "", inner))})
        return f'<h2 id="{hid}">{inner}</h2>'
    out = re.sub(r"<h2>(.*?)</h2>", h2, out)
    out = re.sub(r"<h3>(.*?)</h3>", lambda m: f'<h3 id="{cid}--{slug(m.group(1))}">{m.group(1)}</h3>', out)

    part = next(i for i, p in enumerate(PARTS) if num in p[2])
    open(os.path.join(OUT, "chapters", cid + ".html"), "w", encoding="utf-8").write(out)
    manifest.append({"id": cid, "n": num, "title": title, "short": SHORT[num], "part": part,
                     "learn": learn_items, "sections": sections, "mins": max(3, round(words / 170)),
                     "demos": len(re.findall(r"\[\[demo:", raw)), "quiz": sum(b.count("\nQ: ") + b.startswith("Q: ") for b in re.findall(r":::quiz\n(.*?)\n:::", raw, re.S))})

    # search index: one entry per h2 section
    chunks = re.split(r'(<h2 id="[^"]+">.*?</h2>)', out)
    cur = {"c": cid, "s": "", "h": title, "x": ""}
    for ch in chunks:
        m = re.match(r'<h2 id="([^"]+)">(.*?)</h2>', ch)
        if m:
            search.append(cur)
            cur = {"c": cid, "s": m.group(1), "h": html.unescape(re.sub(r"<[^>]+>", "", m.group(2))), "x": ""}
        else:
            txt = re.sub(r"<svg.*?</svg>", " ", ch, flags=re.S)
            txt = html.unescape(re.sub(r"<[^>]+>", " ", txt))
            cur["x"] += " " + re.sub(r"\s+", " ", txt)
    search.append(cur)

for e in search:
    e["x"] = e["x"].strip()[:1500]

PUBLIC = {k: COURSE[k] for k in ("id", "title", "short_name", "intro_html", "footer_html", "repo")}
json.dump({"course": PUBLIC, "parts": [{"name": p[0], "color": p[1]} for p in PARTS], "chapters": manifest},
          open(os.path.join(OUT, "manifest.json"), "w"), ensure_ascii=False)
json.dump(search, open(os.path.join(OUT, "search.json"), "w"), ensure_ascii=False)
open(os.path.join(OUT, "code.css"), "w").write(HtmlFormatter(style="github-dark").get_style_defs(".hl"))

# ---------- course settings into the HTML shell and the web app manifest ----------
idx = os.path.join(OUT, "index.html")
page = open(idx, encoding="utf-8").read()
for key, val in {"TITLE": COURSE["title"], "DESCRIPTION": COURSE["description"], "SHORT_NAME": COURSE["short_name"],
                 "SEARCH_PLACEHOLDER": COURSE["search_placeholder"]}.items():
    page = page.replace("{{" + key + "}}", html.escape(val, quote=True))
open(idx, "w", encoding="utf-8").write(page)

webmanifest = {
    "name": COURSE["title"], "short_name": COURSE["short_name"], "description": COURSE["description"],
    "id": "/node-station-by-station/", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
    "background_color": "#ffffff", "theme_color": "#0e1116", "categories": ["education", "developer"], "lang": "en",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
    "shortcuts": [{"name": sc["name"], "url": "./#" + sc["id"], "icons": [{"src": "icons/icon-192.png", "sizes": "192x192"}]}
                  for sc in COURSE.get("shortcuts", [])],
}
json.dump(webmanifest, open(os.path.join(OUT, "manifest.webmanifest"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)

# ---------- PWA extras ----------
# data.js: everything in one script, so double-clicking index.html (file://) also works
data = {
    "manifest": json.load(open(os.path.join(OUT, "manifest.json"), encoding="utf-8")),
    "search": search,
    "chapters": {os.path.basename(p)[:-5]: open(p, encoding="utf-8").read() for p in glob.glob(os.path.join(OUT, "chapters", "*.html"))},
}
open(os.path.join(OUT, "data.js"), "w", encoding="utf-8").write("window.GUIDE_DATA = " + json.dumps(data, ensure_ascii=False) + ";")

# sw.js: precache every file so the installed app works offline; the cache name changes when any file changes
files = []
for root, _, fs in os.walk(OUT):
    for f in fs:
        rel = os.path.relpath(os.path.join(root, f), OUT).replace(os.sep, "/")
        if rel not in ("sw.js", "data.js"):
            files.append(rel)
files.sort()
digest = hashlib.sha256()
for rel in files:
    digest.update(open(os.path.join(OUT, rel), "rb").read())
sw = open(os.path.join(ROOT, "scripts", "sw.template.js"), encoding="utf-8").read()
sw = sw.replace("__PREFIX__", COURSE["id"] + "-stations").replace("__VERSION__", digest.hexdigest()[:10]).replace("__FILES__", json.dumps(["./"] + files, indent=2))
open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(sw)

print(f"Built {len(manifest)} chapters into app/ ({len(files) + 2} files). Open app/index.html or deploy the app/ folder.")
