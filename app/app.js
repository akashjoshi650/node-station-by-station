{
const LINE_HEX = { red: "#e6261f", blue: "#0a5cff", amber: "#ffb400", green: "#00a05a", purple: "#7a3cff", pink: "#e0457b" };
let COURSE = {}, SUGGEST_URL = "#", KEY = "sbs";   // filled from course settings when the guide loads
const app = document.getElementById("app");
const qInput = document.getElementById("q");
const resultsEl = document.getElementById("results");
const menuBtn = document.getElementById("menuBtn");
let M = null, SEARCH = [], cache = {}, mapObserver = null, pendingSection = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- progress (this browser only) ---------- */
function getDone() {
  try { return new Set(JSON.parse(localStorage.getItem(KEY + "-done") || "[]")); } catch { return new Set(); }
}
function setDone(set) {
  try { localStorage.setItem(KEY + "-done", JSON.stringify([...set])); } catch {}
}
function lastVisited(id) {
  try { if (id) localStorage.setItem(KEY + "-last", id); return localStorage.getItem(KEY + "-last"); } catch { return null; }
}

const color = (c) => LINE_HEX[M.parts[c.part].color];
const byId = (id) => M.chapters.find((c) => c.id === id);

/* ---------- home ---------- */
function home() {
  document.title = COURSE.title;
  menuBtn.hidden = true;
  const done = getDone();
  const total = M.chapters.length;
  const n = M.chapters.filter((c) => done.has(c.id)).length;
  const next = M.chapters.find((c) => !done.has(c.id)) || M.chapters[0];
  const last = lastVisited();
  const cont = last && byId(last) && !done.has(last) ? byId(last) : next;

  const lines = M.parts.map((p, pi) => {
    const items = M.chapters.filter((c) => c.part === pi).map((c) => `
      <a class="stn ${done.has(c.id) ? "done" : ""}" href="#${c.id}" style="--c:${LINE_HEX[p.color]}">
        <span class="num">${c.n}</span>
        <b>${esc(c.title)}</b>
        <small>${esc(c.learn[0] || "")}</small>
        <span class="meta" style="grid-column:2">${c.mins} min read${c.demos ? ` · ${c.demos} live demo${c.demos > 1 ? "s" : ""}` : ""}${c.quiz ? ` · ${c.quiz}-question quiz` : ""}${done.has(c.id) ? " · done" : ""}</span>
      </a>`).join("");
    return `<section class="linecol"><h2><i style="background:${LINE_HEX[p.color]}"></i>${esc(p.name)}</h2>${items}</section>`;
  }).join("");

  app.innerHTML = `
    <section class="band">
      <div class="home-head">
        <div>
          <h1>${esc(COURSE.title)}</h1>
          <p>${COURSE.intro_html.replace("{total}", total)}</p>
        </div>
        <div class="progress">
          <div><div class="meter" aria-hidden="true"><i style="width:${(n / total) * 100}%"></i></div>
          <div class="meta" style="margin-top:6px">${n} of ${total} stations done</div></div>
          <a class="btn" href="#${cont.id}">${n || last ? `Continue: ${esc(cont.short)}` : "Start the course"}</a>
        </div>
      </div>
      <div class="mapwrap">
        <div class="legend">${M.parts.map((p) => `<span><i style="background:${LINE_HEX[p.color]}"></i>${esc(p.name)}</span>`).join("")}<a class="suggest" href="${SUGGEST_URL}" target="_blank" rel="noopener">+ Suggest a station</a></div>
        <div class="map" id="map" role="group" aria-label="Course map"></div>
      </div>
    </section>
    <section class="band" style="padding-top:8px"><div class="lines">${lines}</div></section>
    <footer class="band" style="padding-top:0"><div class="foot">${COURSE.footer_html.replaceAll("{suggest}", SUGGEST_URL)}</div></footer>`;

  const mapEl = document.getElementById("map");
  const draw = () => drawMap(mapEl, done, next.id);
  if (mapObserver) mapObserver.disconnect();
  mapObserver = new ResizeObserver(draw);
  mapObserver.observe(mapEl);
}

function wrapLabel(s, max) {
  const words = s.split(" "), out = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  out.push(cur);
  return out;
}

function drawMap(el, done, nextId) {
  const W = el.clientWidth;
  if (!W) return;
  let svg = "";
  const station = (c, x, y, col, label, anchor = "middle", lx = 0, ly = 30) => {
    const isDone = done.has(c.id), isNext = c.id === nextId;
    const lines = wrapLabel(label, W < 600 ? 40 : Math.max(9, Math.floor((W - 100) / 6 / 7.2)));
    const tl = lines.map((t, i) => `<tspan x="${x + lx}" dy="${i ? 15 : 0}">${esc(t)}</tspan>`).join("");
    return `<g class="st" tabindex="0" role="link" data-id="${c.id}" aria-label="Station ${c.n}: ${esc(c.title)}${isDone ? " (done)" : ""}">
      ${isNext ? `<circle class="pulse" cx="${x}" cy="${y}" r="11" fill="${col}"/>` : ""}
      <circle cx="${x}" cy="${y}" r="${isNext ? 12 : 10}" style="fill:${isDone ? col : "var(--bg)"}" stroke="${col}" stroke-width="4.5"/>
      ${isDone ? `<path d="M${x - 4.5},${y} l3,3.2 l6,-6.4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ""}
      <text x="${x + lx}" y="${y + ly}" text-anchor="${anchor}" font-size="13" font-weight="${isNext ? 800 : 600}">${tl}</text></g>`;
  };

  if (W >= 600) {
    const padX = 54, gap = 112, top = 46;
    const H = top + gap * (M.parts.length - 1) + 64;
    let paths = "", nodes = "", prevEnd = null;
    M.parts.forEach((p, pi) => {
      const col = LINE_HEX[p.color];
      const chs = M.chapters.filter((c) => c.part === pi);
      const y = top + pi * gap;
      let xs;
      if (chs.length >= 3 || !prevEnd) {
        xs = chs.map((_, j) => padX + (j * (W - 2 * padX)) / Math.max(1, chs.length - 1));
        if (pi % 2) xs.reverse();
      } else {
        // a short line (e.g. a new Community line): start right under the bend and use normal spacing
        const gap = (W - 2 * padX) / 6, fromRight = prevEnd.x > W / 2;
        xs = chs.map((_, j) => (fromRight ? W - padX - j * gap : padX + j * gap));
      }
      let d = `M${xs[0]},${y}`;
      if (prevEnd) {
        const side = prevEnd.x > W / 2 ? 1 : -1, bx = prevEnd.x + side * 24;
        d = `M${prevEnd.x},${prevEnd.y} L${bx},${prevEnd.y + 24} L${bx},${y - 24} L${xs[0]},${y}`;
      }
      d += ` L${xs[xs.length - 1]},${y}`;
      paths += `<path d="${d}" stroke="${col}" stroke-width="9" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
      chs.forEach((c, j) => {
        const edge = j === 0 || j === chs.length - 1;
        if (!edge) nodes += station(c, xs[j], y, col, c.short);
        else if (xs[j] < W / 2) nodes += station(c, xs[j], y, col, c.short, "start", -12);
        else nodes += station(c, xs[j], y, col, c.short, "end", 12);
      });
      prevEnd = { x: xs[xs.length - 1], y };
    });
    svg = `<svg viewBox="0 0 ${W} ${H}" height="${H}">${paths}${nodes}</svg>`;
    el.style.minHeight = H + "px";
  } else {
    const x = 30, step = 46;
    let y = 30, paths = "", nodes = "", heads = "";
    M.parts.forEach((p, pi) => {
      const col = LINE_HEX[p.color];
      const chs = M.chapters.filter((c) => c.part === pi);
      heads += `<text x="${x + 26}" y="${y - 6}" font-size="12" font-weight="800" style="fill:var(--muted)">${esc(p.name)}</text>`;
      y += 14;
      const y0 = y;
      chs.forEach((c) => { nodes += station(c, x, y, col, `${c.n}  ${c.short}`, "start", 26, 5); y += step; });
      paths += `<path d="M${x},${y0 - (pi ? 46 : 0)} L${x},${y - step}" stroke="${col}" stroke-width="9" stroke-linecap="round"/>`;
      y += 22;
    });
    svg = `<svg viewBox="0 0 ${W} ${y}" height="${y}">${paths}${heads}${nodes}</svg>`;
    el.style.minHeight = "0";
  }
  el.innerHTML = svg;
  el.querySelectorAll(".st").forEach((g) => {
    g.addEventListener("click", () => (location.hash = g.dataset.id));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.hash = g.dataset.id; } });
  });
}

/* ---------- chapter ---------- */
function sidebar(cur) {
  const done = getDone();
  return `<a class="home-link" href="#">← Course map</a>` + M.parts.map((p, pi) => `
    <h3>${esc(p.name)}</h3>` + M.chapters.filter((c) => c.part === pi).map((c) => `
      <a href="#${c.id}" class="${c.id === cur ? "cur" : ""} ${done.has(c.id) ? "done" : ""}" style="--c:${LINE_HEX[p.color]}">
        <span class="dot"></span>${c.n}. ${esc(c.short)}</a>`).join("")).join("");
}

async function chapter(id) {
  const c = byId(id);
  if (!c) { location.hash = ""; return; }
  lastVisited(id);
  document.title = `${c.short} · ${COURSE.title}`;
  menuBtn.hidden = false;
  const idx = M.chapters.indexOf(c);
  const prev = M.chapters[idx - 1], next = M.chapters[idx + 1];
  const col = color(c);

  app.innerHTML = `
    <div class="ch">
      <nav class="side" id="side" aria-label="Chapters">${sidebar(id)}</nav>
      <article style="--c:${col}">
        <span class="chip"><i></i>Station ${c.n} · ${esc(M.parts[c.part].name)}</span>
        <h1>${esc(c.title)}</h1>
        <div class="meta">${c.mins} min read${c.demos ? ` · ${c.demos} live demo${c.demos > 1 ? "s" : ""}` : ""}${c.quiz ? ` · quiz at the end` : ""}</div>
        ${c.sections.length > 1 ? `<div class="toc" role="navigation" aria-label="On this page">${c.sections.map((s) => `<button type="button" data-s="${s.id}">${esc(s.t)}</button>`).join("")}</div>` : ""}
        <div id="body"><p class="loading">Loading…</p></div>
        <div class="end">
          <button class="donebtn" id="doneBtn" type="button"></button>
          <p class="meta" style="margin-top:14px">Spotted a mistake or have an idea for this station? <a href="${SUGGEST_URL}" target="_blank" rel="noopener">Suggest an improvement</a></p>
          <div class="pn">
            ${prev ? `<a href="#${prev.id}"><small>← Previous station</small><b>${esc(prev.short)}</b></a>` : ""}
            ${next ? `<a class="nx" href="#${next.id}"><small>Next station →</small><b>${esc(next.short)}</b></a>` : ""}
          </div>
        </div>
      </article>
    </div>`;
  window.scrollTo(0, 0);

  const side = document.getElementById("side");
  side.querySelector(".cur")?.scrollIntoView({ block: "center" });
  app.querySelectorAll(".toc button").forEach((b) => b.addEventListener("click", () => document.getElementById(b.dataset.s)?.scrollIntoView({ behavior: "smooth" })));

  const doneBtn = document.getElementById("doneBtn");
  const paintDone = () => {
    const on = getDone().has(id);
    doneBtn.classList.toggle("on", on);
    doneBtn.textContent = on ? "Station done ✓ (click to undo)" : "Mark this station as done";
  };
  doneBtn.addEventListener("click", () => {
    const s = getDone();
    s.has(id) ? s.delete(id) : s.add(id);
    setDone(s);
    paintDone();
    side.innerHTML = sidebar(id);
  });
  paintDone();

  try {
    if (!cache[id]) {
      const res = await fetch(`chapters/${id}.html`);
      if (!res.ok) throw new Error(res.status);
      cache[id] = await res.text();
    }
  } catch {
    document.getElementById("body").innerHTML = `<p class="loading">This chapter couldn't load. Try refreshing the page.</p>`;
    return;
  }
  if (location.hash.slice(1) !== id) return;
  const body = document.getElementById("body");
  body.innerHTML = cache[id];
  enhance(body);
  if (pendingSection) {
    document.getElementById(pendingSection)?.scrollIntoView();
    pendingSection = null;
  }
}

function enhance(root) {
  root.querySelectorAll("table").forEach((t) => {
    const w = document.createElement("div");
    w.className = "tablewrap";
    t.replaceWith(w);
    w.appendChild(t);
  });
  root.querySelectorAll(".hl").forEach((block) => {
    const b = document.createElement("button");
    b.className = "copy";
    b.type = "button";
    b.textContent = "Copy";
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(block.querySelector("pre").innerText);
        b.textContent = "Copied";
      } catch {
        b.textContent = "Select & copy";
      }
      setTimeout(() => (b.textContent = "Copy"), 1600);
    });
    block.appendChild(b);
  });
  root.querySelectorAll(".q").forEach((q) => {
    const correct = Number(q.dataset.correct);
    const exp = q.querySelector(".exp");
    q.querySelectorAll(".opt").forEach((o) => o.addEventListener("click", () => {
      const i = Number(o.dataset.i);
      q.querySelectorAll(".opt").forEach((x) => {
        x.disabled = true;
        if (Number(x.dataset.i) === correct) x.classList.add("right");
      });
      if (i !== correct) o.classList.add("wrong");
      exp.innerHTML = `<b>${i === correct ? "Correct!" : "Not quite."}</b> ` + exp.innerHTML;
      exp.hidden = false;
    }));
  });
  // self-check boxes: remember ticks per chapter
  const checks = [...root.querySelectorAll("li.check input")];
  if (checks.length) {
    const ck = KEY + "-checks-" + (location.hash.slice(1).split("--")[0] || "x");
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(ck) || "[]"); } catch {}
    checks.forEach((c, i) => {
      c.checked = saved.includes(i);
      c.addEventListener("change", () => {
        const on = checks.map((x, j) => (x.checked ? j : -1)).filter((j) => j >= 0);
        try { localStorage.setItem(ck, JSON.stringify(on)); } catch {}
      });
    });
  }
  root.querySelectorAll(".demo").forEach((el) => {
    const fn = window.Demos && window.Demos[el.dataset.demo];
    if (fn) {
      try { fn(el); } catch (e) { el.textContent = "This demo couldn't start."; }
    }
  });
}

/* ---------- search ---------- */
let sel = 0, hits = [];
function runSearch() {
  const q = qInput.value.trim().toLowerCase();
  if (q.length < 2) { resultsEl.hidden = true; return; }
  const terms = q.split(/\s+/);
  hits = SEARCH.map((e) => {
    const h = e.h.toLowerCase(), x = e.x.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (h.includes(t)) score += 5;
      else if (x.includes(t)) score += 1;
      else return null;
    }
    return { e, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);

  if (!hits.length) {
    resultsEl.innerHTML = `<div style="padding:12px;color:var(--muted)">No results for “${esc(q)}”.</div>`;
  } else {
    resultsEl.innerHTML = hits.map(({ e }, i) => {
      const x = e.x, at = x.toLowerCase().indexOf(terms[0]);
      const start = Math.max(0, at - 50);
      let snip = (start ? "…" : "") + x.slice(start, start + 140) + "…";
      snip = esc(snip).replace(new RegExp(terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi"), (m) => `<mark>${m}</mark>`);
      const c = byId(e.c);
      return `<button type="button" data-i="${i}" class="${i === sel ? "sel" : ""}"><b>${esc(e.h)}</b><small>Station ${c.n} · ${esc(c.short)}</small><small>${snip}</small></button>`;
    }).join("");
    resultsEl.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => openHit(Number(b.dataset.i))));
  }
  resultsEl.hidden = false;
}
function openHit(i) {
  const h = hits[i];
  if (!h) return;
  resultsEl.hidden = true;
  qInput.value = "";
  pendingSection = h.e.s || null;
  if (location.hash.slice(1) === h.e.c) {
    if (pendingSection) document.getElementById(pendingSection)?.scrollIntoView({ behavior: "smooth" });
    pendingSection = null;
  } else location.hash = h.e.c;
}
qInput.addEventListener("input", () => { sel = 0; runSearch(); });
qInput.addEventListener("keydown", (e) => {
  if (resultsEl.hidden) return;
  if (e.key === "ArrowDown") { sel = Math.min(sel + 1, hits.length - 1); runSearch(); e.preventDefault(); }
  if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); runSearch(); e.preventDefault(); }
  if (e.key === "Enter") openHit(sel);
  if (e.key === "Escape") resultsEl.hidden = true;
});
document.addEventListener("click", (e) => { if (!e.target.closest(".search")) resultsEl.hidden = true; });

/* ---------- mobile sidebar ---------- */
let scrim = null;
function closeSide() {
  document.getElementById("side")?.classList.remove("open");
  scrim?.remove();
  scrim = null;
  menuBtn.setAttribute("aria-expanded", "false");
}
menuBtn.addEventListener("click", () => {
  const side = document.getElementById("side");
  if (!side) return;
  if (side.classList.contains("open")) return closeSide();
  side.classList.add("open");
  menuBtn.setAttribute("aria-expanded", "true");
  scrim = document.createElement("div");
  scrim.className = "scrim";
  scrim.addEventListener("click", closeSide);
  document.body.appendChild(scrim);
});

/* ---------- router ---------- */
function route() {
  closeSide();
  if (mapObserver) { mapObserver.disconnect(); mapObserver = null; }
  const id = location.hash.slice(1);
  if (id && byId(id)) chapter(id);
  else home();
}
window.addEventListener("hashchange", route);

/* Opened by double-clicking index.html (file://)? Browsers block fetch() there,
   so load everything from one bundled script instead. */
function loadBundle() {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "data.js";
    s.onload = () => (window.GUIDE_DATA ? resolve(window.GUIDE_DATA) : reject());
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

const boot = location.protocol === "file:"
  ? loadBundle().then((d) => { cache = d.chapters; return [d.manifest, d.search]; })
  : Promise.all([fetch("manifest.json").then((r) => r.json()), fetch("search.json").then((r) => r.json())]);

boot
  .then(([m, s]) => {
    M = m; SEARCH = s; COURSE = m.course;
    KEY = COURSE.id; SUGGEST_URL = `https://github.com/${COURSE.repo}/issues/new?template=suggest-a-station.yml`;
    route();
  })
  .catch(() => { app.innerHTML = `<p class="loading band">The guide couldn't load. Please refresh the page.</p>`; });
}
