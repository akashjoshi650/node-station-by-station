"""Tiny helper to draw consistent box-and-arrow diagrams as SVG."""
from html import escape

STYLES = {
    "blue":   ("#e7f6fb", "#087ea4", "#0b4f66"),
    "dark":   ("#0f172a", "#0f172a", "#ffffff"),
    "cyan":   ("#58c4dc", "#2a9fbd", "#0b1220"),
    "orange": ("#fff4e8", "#f97316", "#7c2d12"),
    "green":  ("#ecfdf5", "#10b981", "#065f46"),
    "purple": ("#f5f3ff", "#7c3aed", "#4c1d95"),
    "grey":   ("#f8fafc", "#94a3b8", "#334155"),
    "red":    ("#fef2f2", "#ef4444", "#7f1d1d"),
    "white":  ("#ffffff", "#cbd5e1", "#1e293b"),
}
ARROW_COLORS = {"#475569": "a0", "#087ea4": "a1", "#f97316": "a2", "#7c3aed": "a3", "#10b981": "a4", "#ef4444": "a5", "#94a3b8": "a6"}


class D:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.items = []
        self.boxes = {}

    # ---------- primitives ----------
    def box(self, bid, x, y, w, h, label, style="blue", r=8, dashed=False, align="middle", fs=12.5):
        fill, stroke, text = STYLES[style]
        dash = ' stroke-dasharray="5 4"' if dashed else ""
        self.items.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="1.6"{dash}/>')
        self.boxes[bid] = (x, y, w, h)
        lines = label.split("|") if label else []
        if lines:
            lh = fs + 4
            total = lh + (len(lines) - 1) * (fs + 2)
            cy = y + h / 2 - total / 2 + fs
            tx = x + w / 2 if align == "middle" else x + 10
            for i, ln in enumerate(lines):
                mono = ln.startswith("~")
                if mono:
                    ln = ln[1:]
                size = fs if i == 0 else fs - 1.8
                weight = "700" if i == 0 and not mono else "400"
                fam = "DejaVu Sans Mono, monospace" if mono else "Inter, DejaVu Sans, sans-serif"
                if mono:
                    size -= 1
                    ln = ln.replace(" ", "\u00a0")
                col = text if i == 0 else text
                op = "" if i == 0 else ' opacity="0.85"'
                self.items.append(
                    f'<text x="{tx}" y="{cy:.1f}" text-anchor="{align if align=="middle" else "start"}" font-family="{fam}" '
                    f'font-size="{size}" font-weight="{weight}" fill="{col}"{op}>{escape(ln)}</text>')
                cy += lh if i == 0 else fs + 2
        return self

    def text(self, x, y, s, size=11, color="#475569", anchor="middle", weight="400", mono=False, italic=False):
        if mono:
            s = s.replace(" ", "\u00a0")
        fam = "DejaVu Sans Mono, monospace" if mono else "Inter, DejaVu Sans, sans-serif"
        st = ' font-style="italic"' if italic else ""
        self.items.append(f'<text xml:space="preserve" x="{x}" y="{y}" text-anchor="{anchor}" font-family="{fam}" font-size="{size}" font-weight="{weight}" fill="{color}"{st}>{escape(s)}</text>')
        return self

    def region(self, x, y, w, h, label="", color="#94a3b8", fill="none"):
        self.items.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{color}" stroke-width="1.3" stroke-dasharray="6 5"/>')
        if label:
            self.text(x + 10, y + 16, label, size=10.5, color=color, anchor="start", weight="700")
        return self

    def pt(self, bid, side, t=0.5):
        x, y, w, h = self.boxes[bid]
        return {"t": (x + w * t, y), "b": (x + w * t, y + h), "l": (x, y + h * t), "r": (x + w, y + h * t)}[side]

    def auto_sides(self, a, b):
        ax, ay, aw, ah = self.boxes[a]
        bx, by, bw, bh = self.boxes[b]
        acx, acy, bcx, bcy = ax + aw / 2, ay + ah / 2, bx + bw / 2, by + bh / 2
        if bx >= ax + aw - 2 and abs(bcy - acy) < (ah + bh) / 2:
            return "r", "l"
        if bx + bw <= ax + 2 and abs(bcy - acy) < (ah + bh) / 2:
            return "l", "r"
        return ("b", "t") if bcy > acy else ("t", "b")

    def arrow(self, a, b, label="", sa=None, sb=None, ta=0.5, tb=0.5, color="#475569", dashed=False, via=None,
              lx=0, ly=0, lcolor=None, both=False):
        if sa is None or sb is None:
            s1, s2 = self.auto_sides(a, b)
            sa, sb = sa or s1, sb or s2
        p1 = self.pt(a, sa, ta) if isinstance(a, str) else a
        p2 = self.pt(b, sb, tb) if isinstance(b, str) else b
        return self.line([p1] + (via or []) + [p2], label, color, dashed, lx, ly, lcolor, both)

    def line(self, pts, label="", color="#475569", dashed=False, lx=0, ly=0, lcolor=None, both=False, head=True):
        mid = ARROW_COLORS.get(color, "a0")
        d = " ".join(("M" if i == 0 else "L") + f"{x:.1f},{y:.1f}" for i, (x, y) in enumerate(pts))
        dash = ' stroke-dasharray="5 4"' if dashed else ""
        me = f' marker-end="url(#{mid})"' if head else ""
        ms = f' marker-start="url(#{mid}s)"' if both else ""
        self.items.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.6"{dash}{me}{ms}/>')
        if label:
            # label at the middle of the longest segment
            best, seg = 0, (pts[0], pts[1])
            for i in range(len(pts) - 1):
                (x1, y1), (x2, y2) = pts[i], pts[i + 1]
                L = abs(x2 - x1) + abs(y2 - y1)
                if L > best:
                    best, seg = L, (pts[i], pts[i + 1])
            (x1, y1), (x2, y2) = seg
            mx, my = (x1 + x2) / 2 + lx, (y1 + y2) / 2 + ly
            lines = label.split("|")
            wmax = max(len(l) for l in lines) * 6.1 + 10
            hh = 15 * len(lines) + 2
            self.items.append(f'<rect x="{mx - wmax/2:.1f}" y="{my - hh/2:.1f}" width="{wmax:.1f}" height="{hh}" rx="4" fill="#ffffff" opacity="0.95"/>')
            for i, l in enumerate(lines):
                yy = my - hh / 2 + 12 + i * 15
                mono = l.startswith("~")
                self.text(mx, yy, l[1:] if mono else l, size=10.5, color=lcolor or color, mono=mono, weight="600")
        return self

    def svg(self):
        defs = []
        for c, mid in ARROW_COLORS.items():
            defs.append(f'<marker id="{mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>')
            defs.append(f'<marker id="{mid}s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>')
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}">'
                f'<defs>{"".join(defs)}</defs>{"".join(self.items)}</svg>')
