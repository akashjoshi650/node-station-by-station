"""Draws every diagram for the Node course into content/diagrams/*.svg."""
import os
from svgkit import D

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "content", "diagrams")
os.makedirs(OUT, exist_ok=True)
figs = {}
BLUE, ORANGE, PURPLE, GREEN, RED, GREY, INK = "#087ea4", "#f97316", "#7c3aed", "#10b981", "#ef4444", "#94a3b8", "#475569"
NOTE = "#64748b"

# ---------- 1. client-server ----------
d = D(680, 200)
d.box("c", 20, 55, 170, 90, "Client|browser, phone app,|Postman, curl", "blue")
d.box("s", 255, 55, 170, 90, "Server|your Node + Express|code runs here", "dark")
d.box("db", 490, 55, 170, 90, "Database|MySQL / PostgreSQL|stores the data", "green")
d.arrow("c", "s", "request", ta=0.35, tb=0.35, color=BLUE)
d.arrow("s", "c", "response", sa="l", sb="r", ta=0.7, tb=0.7, color=ORANGE)
d.arrow("s", "db", "SQL query", ta=0.35, tb=0.35, color=GREEN)
d.arrow("db", "s", "rows", sa="l", sb="r", ta=0.7, tb=0.7, color=GREY, lcolor=INK)
d.text(340, 30, "The client asks, the server answers", size=11, color=NOTE, italic=True)
d.text(340, 180, "The client never talks to the database directly", size=11, color=NOTE, italic=True)
figs["client-server"] = d

# ---------- 2. url-journey ----------
d = D(680, 215)
W, G = 118, 19
steps = [("1. DNS lookup|name → IP address|~93.184.215.14", "grey"),
         ("2. Connect|TCP + TLS|(the S in HTTPS)", "purple"),
         ("3. Request|~GET /notes HTTP/1.1|headers, body", "blue"),
         ("4. Server works|routes, database,|builds a response", "dark"),
         ("5. Response|~200 OK + HTML/JSON|browser shows it", "green")]
for i, (lab, st) in enumerate(steps):
    d.box(f"s{i}", 8 + i * (W + G), 60, W, 92, lab, st, fs=11.5)
for i in range(4):
    d.arrow(f"s{i}", f"s{i+1}")
d.text(340, 35, "You type example.com/notes and press Enter…", size=11.5, color=NOTE, italic=True)
d.text(340, 190, "All of this usually takes well under a second", size=11, color=NOTE, italic=True)
figs["url-journey"] = d

# ---------- 3. async-evolution ----------
d = D(680, 250)
cols = [("Callbacks", "orange", ["~getUser(id, (err, u) => {", "~  getNotes(u, (err, n) => {", "~    show(n);", "~  });", "~});"], "nesting grows → \"callback hell\""),
        ("Promises", "purple", ["~getUser(id)", "~  .then(u => getNotes(u))", "~  .then(n => show(n))", "~  .catch(handle);", ""], "a flat chain, one .catch"),
        ("async / await", "green", ["~try {", "~  const u = await getUser(id);", "~  const n = await getNotes(u);", "~  show(n);", "~} catch (e) { handle(e); }"], "reads top to bottom ✓")]
for i, (title, st, code, note) in enumerate(cols):
    x = 15 + i * 222
    d.box(f"h{i}", x, 20, 206, 34, title, st, fs=13)
    d.box(f"b{i}", x, 62, 206, 130, "", "white")
    for j, ln in enumerate(code):
        if ln:
            d.text(x + 10, 86 + j * 21, ln[1:], size=10.2, color="#1e293b", anchor="start", mono=True)
    d.text(x + 103, 215, note, size=10.5, color=NOTE, italic=True)
for i in range(2):
    d.arrow(f"h{i}", f"h{i+1}", "", color=GREY)
d.text(340, 242, "Same job: get a user, then their notes, then show them", size=10.5, color=NOTE)
figs["async-evolution"] = d

# ---------- 4. event-loop ----------
d = D(680, 315)
d.region(15, 15, 215, 165, "CALL STACK  (one thread)", INK)
d.box("st3", 35, 45, 175, 34, "~console.log(\"hi\")", "dark", fs=12)
d.box("st2", 35, 85, 175, 34, "~handleRequest()", "dark", fs=12)
d.box("st1", 35, 125, 175, 34, "~main()", "dark", fs=12)
d.box("os", 455, 25, 210, 85, "Node APIs / OS|timers, files, network,|database sockets (slow work)", "grey", fs=12)
d.region(445, 150, 230, 155, "QUEUES", INK)
d.box("mq", 460, 175, 200, 52, "Microtasks|~.then() · after await", "purple", fs=12)
d.box("tq", 460, 240, 200, 52, "Tasks|~setTimeout · I/O callbacks", "orange", fs=12)
d.box("loop", 15, 215, 215, 80, "Event loop|is the stack empty?|then move the next callback", "blue", fs=12)
d.arrow("st2", "os", "1. start async work", sa="r", sb="l", tb=0.6, via=[(330, 102), (330, 76)], color=INK)
d.line([(560, 110), (560, 168)], "2. done: queue the callback", color=INK)
d.line([(460, 201), (330, 201), (330, 232), (234, 232)], "3a. ALL microtasks first", color=PURPLE)
d.line([(460, 266), (234, 266)], "3b. then one task", color=ORANGE)
d.line([(122, 215), (122, 184)], color=BLUE)
d.text(130, 202, "4. run it on the stack", size=10.5, color=BLUE, anchor="start", weight="600")
figs["event-loop"] = d

# ---------- 5. http-anatomy ----------
d = D(680, 290)
for i, (title, st, lines) in enumerate([
        ("REQUEST  (client → server)", "blue", [("start line", "~POST /api/notes HTTP/1.1"), ("headers", "~Host: api.example.com|~Content-Type: application/json|~Authorization: Bearer eyJhbGci…"), ("empty line", ""), ("body", "~{ \"title\": \"Buy milk\" }")]),
        ("RESPONSE  (server → client)", "green", [("status line", "~HTTP/1.1 201 Created"), ("headers", "~Content-Type: application/json|~Location: /api/notes/42|~Set-Cookie: sid=…; HttpOnly"), ("empty line", ""), ("body", "~{ \"id\": 42, \"title\": \"Buy milk\" }")])]):
    x = 15 + i * 333
    d.text(x + 160, 22, title, size=11.5, color=BLUE if i == 0 else "#065f46", weight="700")
    y = 34
    for k, (lab, content) in enumerate(lines):
        h = {0: 34, 1: 76, 2: 18, 3: 40}[k]
        if lab == "empty line":
            d.box(f"r{i}{k}", x + 80, y, 237, h, "", "white", dashed=True, r=4)
        else:
            d.box(f"r{i}{k}", x + 80, y, 237, h, content, st if k != 3 else "white", r=6, align="start", fs=11.5)
        d.text(x + 72, y + h / 2 + 4, lab, size=10, color=NOTE, anchor="end")
        y += h + 8
d.text(340, 280, "Headers are \"Name: value\" lines. The empty line says \"headers are over, body next\".", size=10.5, color=NOTE, italic=True)
figs["http-anatomy"] = d

# ---------- 6. cors ----------
d = D(680, 300)
d.box("b", 20, 20, 200, 60, "Browser|page from app.example.com", "blue")
d.box("s", 460, 20, 200, 60, "API server|api.example.com", "dark")
d.line([(120, 80), (120, 272)], color=GREY, head=False, dashed=True)
d.line([(560, 80), (560, 272)], color=GREY, head=False, dashed=True)
d.line([(120, 110), (556, 110)], "~1. OPTIONS /api/notes  (preflight)|~Origin: https://app.example.com", color=PURPLE)
d.line([(560, 160), (124, 160)], "~2. 204  Access-Control-Allow-Origin: https://app.example.com|~Access-Control-Allow-Methods: GET, POST, PATCH", color=GREEN)
d.line([(120, 210), (556, 210)], "~3. the real request: POST /api/notes", color=BLUE)
d.line([(560, 255), (124, 255)], "~4. 201 + data (with the Allow-Origin header)", color=GREEN)
d.text(340, 293, "If step 2 doesn't allow the origin, the browser blocks the request and shows a CORS error", size=10.5, color=RED, italic=True)
figs["cors"] = d

# ---------- 7. middleware-pipeline ----------
d = D(680, 250)
W, G = 100, 12
chain = [("Request", "grey"), ("helmet()|security headers", "purple"), ("express.json()|fills req.body", "purple"),
         ("logger|prints a line", "purple"), ("requireAuth|checks token", "orange"), ("Route handler|res.json(…)", "green")]
for i, (lab, st) in enumerate(chain):
    d.box(f"m{i}", 8 + i * (W + G), 45, W, 70, lab, st, fs=11.5)
for i in range(5):
    d.arrow(f"m{i}", f"m{i+1}")
    if i:
        d.text(8 + i * (W + G) + W + G / 2, 36, "next()", size=10.5, color=INK, weight="600")
d.box("err", 120, 170, 200, 50, "Error handler|(err, req, res, next)", "red")
d.box("early", 420, 170, 140, 50, "Early response|401 Please log in", "orange", fs=11.5)
d.box("res", 572, 170, 100, 50, "Response|200 OK", "green")
d.arrow("m2", "err", "next(err) / throw", sa="b", sb="t", tb=(282 - 120) / 200, color=RED)
d.arrow("m4", "early", "no token", sa="b", sb="t", tb=(506 - 420) / 140, color=ORANGE)
d.arrow("m5", "res", "", sa="b", sb="t", tb=(618 - 572) / 100, color=GREEN)
d.text(340, 242, "Order of app.use() = order of the chain. Any step can stop the request.", size=11, color=NOTE, italic=True)
figs["middleware-pipeline"] = d

# ---------- 8. rest-map ----------
d = D(680, 250)
d.box("res", 20, 85, 160, 80, "Resource|notes", "dark", fs=13)
rows = [("GET", "/api/notes", "list notes", "200", "blue"),
        ("POST", "/api/notes", "create a note", "201", "green"),
        ("GET", "/api/notes/42", "read note 42", "200", "blue"),
        ("PATCH", "/api/notes/42", "update note 42", "200", "orange"),
        ("DELETE", "/api/notes/42", "delete note 42", "204", "red")]
for i, (m, url, what, code, st) in enumerate(rows):
    y = 15 + i * 45
    d.box(f"m{i}", 240, y, 78, 34, m, st, fs=12)
    d.box(f"u{i}", 326, y, 142, 34, "~" + url, "white", fs=12)
    d.box(f"w{i}", 476, y, 136, 34, what, "grey", fs=11.5)
    d.box(f"c{i}", 620, y, 44, 34, code, "white", fs=11.5)
    d.line([(180, 125), (210, 125), (210, y + 17), (236, y + 17)], color=GREY)
figs["rest-map"] = d

# ---------- 9. mvc ----------
d = D(680, 260)
d.box("cl", 10, 95, 105, 64, "Client|GET /api/notes", "blue", fs=12)
d.box("rt", 140, 95, 105, 64, "Route|~note.routes.js", "grey", fs=12)
d.box("ct", 270, 95, 125, 64, "Controller|~note.controller.js", "orange", fs=12)
d.box("md", 450, 95, 110, 64, "Model|~note.model.js", "purple", fs=12)
d.box("db", 600, 95, 70, 64, "DB", "green", fs=12)
d.box("vw", 270, 195, 125, 52, "View|JSON or EJS page", "green", fs=12)
d.arrow("cl", "rt", "")
d.arrow("rt", "ct", "")
d.arrow("ct", "md", "ask", ta=0.3, tb=0.3)
d.arrow("md", "ct", "data", sa="l", sb="r", ta=0.75, tb=0.75, color=GREY, lcolor=INK)
d.arrow("md", "db", "SQL", color=GREEN)
d.arrow("ct", "vw", "chooses")
d.arrow("vw", "cl", "response", sa="l", sb="b", via=[(62, 221)], color=ORANGE)
d.text(192, 80, "which URL?", size=10.5, color=NOTE, italic=True)
d.text(332, 80, "what to do?", size=10.5, color=NOTE, italic=True)
d.text(505, 80, "how to store?", size=10.5, color=NOTE, italic=True)
d.text(340, 30, "Each part has one job", size=12, color=NOTE, italic=True)
figs["mvc"] = d

# ---------- 10. table-anatomy ----------
d = D(680, 270)
cols = [("id", "INT", 70), ("name", "VARCHAR", 130), ("email", "VARCHAR · UNIQUE", 210), ("city", "VARCHAR", 120)]
data = [("1", "Asha", "asha@example.com", "Delhi"), ("2", "Ravi", "ravi@example.com", "Mumbai"), ("3", "Meera", "meera@example.com", "NULL")]
x0, y0 = 70, 60
x = x0
for ci, (name, typ, w) in enumerate(cols):
    d.box(f"h{ci}", x, y0, w, 44, f"{name}|~{typ}", "dark" if ci else "orange", r=0, fs=12)
    for ri, row in enumerate(data):
        v = row[ci]
        d.box(f"c{ri}{ci}", x, y0 + 44 + ri * 36, w, 36, ("~" if ci == 0 else "") + v, "white" if ci else "orange", r=0, fs=12)
    x += w
d.text(x0 + 265, 30, "table: users", size=13, color="#1e293b", weight="700")
d.region(x0 - 6, y0 + 44 + 36 - 3, 536, 42, "", BLUE)
d.text(x0 + 540, y0 + 44 + 36 + 22, "← a row", size=11, color=BLUE, anchor="start", weight="700")
d.text(x0 + 35, y0 + 44 + 3 * 36 + 22, "↑ primary key", size=11, color=ORANGE, weight="700")
d.text(x0 + 70 + 130 + 105, y0 + 44 + 3 * 36 + 22, "↑ a column (name + type)", size=11, color=INK, weight="700")
d.text(x0 + 470, y0 + 44 + 3 * 36 + 22, "↑ NULL = no value", size=11, color=NOTE)
figs["table-anatomy"] = d

# ---------- 11. joins ----------
d = D(680, 300)
def mini(d, bid, x, y, title, rows, st, w=140):
    d.box(bid + "h", x, y, w, 26, title, "dark", r=0, fs=11.5)
    for i, r in enumerate(rows):
        miss = r.endswith("NULL")
        d.box(f"{bid}{i}", x, y + 26 + i * 26, w, 26, "~" + r, "red" if miss else "white", r=0, fs=11)
mini(d, "u", 15, 20, "users", ["1 Asha", "2 Ravi", "3 Meera"], "blue")
mini(d, "n", 15, 160, "notes (user_id)", ["10  1  SQL", "11  1  Gym", "12  2  Milk"], "green")
d.text(85, 290, "Meera has no notes", size=10.5, color=NOTE, italic=True)
d.text(330, 24, "users INNER JOIN notes", size=12, color=BLUE, weight="700")
mini(d, "i", 250, 34, "name · title", ["Asha  SQL", "Asha  Gym", "Ravi  Milk"], "blue", w=160)
d.text(330, 160, "only matching rows", size=10.5, color=NOTE, italic=True)
d.text(560, 24, "users LEFT JOIN notes", size=12, color=PURPLE, weight="700")
mini(d, "l", 480, 34, "name · title", ["Asha  SQL", "Asha  Gym", "Ravi  Milk", "Meera NULL"], "purple", w=160)
d.text(560, 186, "every user kept;", size=10.5, color=NOTE, italic=True)
d.text(560, 200, "no match → NULL", size=10.5, color=NOTE, italic=True)
d.line([(155, 100), (246, 100)], color=BLUE)
d.line([(155, 210), (440, 210), (440, 120), (476, 120)], color=PURPLE)
d.text(450, 260, "ON notes.user_id = users.id", size=11.5, color=INK, mono=True)
figs["joins"] = d

# ---------- 12. er-diagram ----------
d = D(680, 275)
def entity(d, bid, x, y, title, fields, st, w=170):
    d.box(bid, x, y, w, 40 + 20 * len(fields), "", "white")
    d.box(bid + "h", x, y, w, 30, title, st, fs=12.5)
    for i, f in enumerate(fields):
        d.text(x + 10, y + 47 + i * 20, f, size=10.8, color="#1e293b", anchor="start", mono=True)
    d.boxes[bid] = (x, y, w, 40 + 20 * len(fields))
entity(d, "users", 20, 40, "users", ["PK id", "   name", "   email UNIQUE", "   password_hash", "   role"], "dark")
entity(d, "notes", 255, 40, "notes", ["PK id", "FK user_id", "   title", "   content", "   pinned"], "blue")
entity(d, "nt", 490, 20, "note_tags", ["FK note_id", "FK tag_id", "PK (both)"], "grey")
entity(d, "tags", 490, 165, "tags", ["PK id", "   name UNIQUE"], "green")
d.arrow("users", "notes", "", sa="r", sb="l", ta=0.35, tb=0.35)
d.text(200, 85, "1", size=13, color=INK, weight="700"); d.text(243, 85, "N", size=13, color=INK, weight="700")
d.arrow("notes", "nt", "", sa="r", sb="l", ta=0.3, tb=0.5)
d.text(438, 80, "1", size=13, color=INK, weight="700"); d.text(476, 58, "N", size=13, color=INK, weight="700")
d.arrow("tags", "nt", "", sa="t", sb="b")
d.text(592, 155, "1", size=13, color=INK, weight="700"); d.text(592, 136, "N", size=13, color=INK, weight="700")
d.text(130, 205, "one user has many notes", size=10.5, color=NOTE, italic=True)
d.text(340, 262, "notes ↔ tags is many-to-many, so it goes through the join table note_tags", size=10.5, color=NOTE, italic=True)
figs["er-diagram"] = d

# ---------- 13. pool ----------
d = D(680, 260)
for i in range(4):
    d.box(f"r{i}", 15, 20 + i * 52, 120, 40, f"Request {i+1}", "blue" if i < 3 else "grey", fs=12)
d.region(200, 20, 240, 210, "POOL  (connectionLimit: 3)", PURPLE)
for i in range(3):
    d.box(f"c{i}", 225, 50 + i * 55, 190, 42, f"connection {i+1}|busy", "purple", fs=12)
d.box("db", 520, 80, 140, 90, "Database|MySQL / Postgres", "green")
d.arrow("r0", "c0", "borrow", sa="r", sb="l", ta=0.5, tb=0.5, color=BLUE)
d.arrow("r1", "c1", "", sa="r", sb="l", ta=0.5, tb=0.5, color=BLUE)
d.arrow("r2", "c2", "", sa="r", sb="l", ta=0.5, tb=0.5, color=BLUE)
d.line([(135, 196), (192, 196)], color=GREY, dashed=True)
d.text(110, 250, "Request 4 waits until one is free", size=10.5, color=NOTE, italic=True)
for i in range(3):
    d.arrow(f"c{i}", "db", "", sa="r", sb="l", tb=0.3 + 0.2 * i, color=GREEN)
d.text(440, 250, "After the query: release() → it goes back to the pool", size=10.5, color=NOTE, italic=True)
figs["pool"] = d

# ---------- 14. cookie-flow ----------
d = D(680, 280)
d.box("b", 20, 15, 200, 50, "Browser", "blue")
d.box("s", 460, 15, 200, 50, "Server", "dark")
d.line([(120, 65), (120, 270)], color=GREY, head=False, dashed=True)
d.line([(560, 65), (560, 270)], color=GREY, head=False, dashed=True)
d.line([(120, 95), (556, 95)], "~POST /api/theme   { \"theme\": \"dark\" }", color=BLUE)
d.line([(560, 140), (124, 140)], "~200 OK|~Set-Cookie: theme=dark; Max-Age=2592000", color=ORANGE)
d.box("jar", 15, 160, 95, 46, "cookie jar|~theme=dark", "orange", fs=11)
d.line([(120, 220), (556, 220)], "~GET /api/settings|~Cookie: theme=dark   (sent automatically)", color=BLUE)
d.text(340, 268, "Every later request to this site carries the cookie, until it expires", size=10.5, color=NOTE, italic=True)
figs["cookie-flow"] = d

# ---------- 15. session-flow ----------
d = D(680, 300)
d.box("b", 15, 15, 170, 50, "Browser", "blue")
d.box("s", 255, 15, 170, 50, "Express + express-session", "dark", fs=11.5)
d.box("st", 495, 15, 170, 50, "Session store|Redis / database", "purple", fs=12)
for x in (100, 340, 580):
    d.line([(x, 65), (x, 290)], color=GREY, head=False, dashed=True)
d.line([(100, 95), (336, 95)], "~POST /login  email + password", color=BLUE)
d.line([(340, 125), (576, 125)], "~save  a8f3… → { userId: 7 }", color=PURPLE)
d.line([(340, 160), (104, 160)], "~Set-Cookie: sid=a8f3…; HttpOnly", color=ORANGE)
d.line([(100, 205), (336, 205)], "~GET /api/me   Cookie: sid=a8f3…", color=BLUE)
d.line([(340, 230), (576, 230)], "~look up a8f3…", color=PURPLE)
d.line([(576, 252), (344, 252)], "~{ userId: 7 }", color=GREY, lcolor=INK)
d.line([(340, 278), (104, 278)], "~200 { id: 7, name: \"Asha\" }", color=GREEN)
figs["session-flow"] = d

# ---------- 16. jwt-structure ----------
d = D(680, 240)
d.box("h", 15, 25, 170, 40, "~eyJhbGciOiJIUzI1NiJ9", "red", fs=11)
d.text(193, 52, ".", size=22, color=INK, weight="700")
d.box("p", 205, 25, 260, 40, "~eyJzdWIiOiI3Iiwicm9sZSI6InVzZXIi…", "purple", fs=11)
d.text(473, 52, ".", size=22, color=INK, weight="700")
d.box("g", 485, 25, 180, 40, "~Xb4RkT9q…", "blue", fs=11)
d.box("hd", 15, 105, 170, 80, "Header|~{ \"alg\": \"HS256\",|~  \"typ\": \"JWT\" }", "red", fs=11.5)
d.box("pd", 205, 105, 260, 80, "Payload (claims)|~{ \"sub\": \"7\", \"role\": \"user\",|~  \"iat\": 1764000000, \"exp\": 1764000900 }", "purple", fs=11.5)
d.box("sg", 485, 105, 180, 80, "Signature|~HMAC-SHA256(|~  header.payload, SECRET)", "blue", fs=11.5)
for a, b in (("h", "hd"), ("p", "pd"), ("g", "sg")):
    d.arrow(a, b, "Base64URL decode" if a != "g" else "", color=GREY, lcolor=INK)
d.text(240, 215, "readable by anyone: never put secrets here", size=11, color=RED, italic=True)
d.text(575, 215, "only the server can make this", size=11, color=BLUE, italic=True)
figs["jwt-structure"] = d

# ---------- 17. jwt-flow ----------
d = D(680, 320)
d.box("c", 15, 15, 170, 50, "Client", "blue")
d.box("s", 255, 15, 170, 50, "API", "dark")
d.box("db", 495, 15, 170, 50, "Database", "green")
for x in (100, 340, 580):
    d.line([(x, 65), (x, 310)], color=GREY, head=False, dashed=True)
d.line([(100, 92), (336, 92)], "~POST /register", color=BLUE)
d.line([(340, 112), (576, 112)], "~INSERT hash = bcrypt(pw)", color=GREEN)
d.line([(100, 150), (336, 150)], "~POST /login  email + password", color=BLUE)
d.line([(340, 170), (576, 170)], "~SELECT → bcrypt.compare()", color=GREEN)
d.line([(340, 200), (104, 200)], "~200 { token: eyJ… }", color=ORANGE)
d.line([(100, 245), (336, 245)], "~GET /api/notes|~Bearer eyJ…", color=BLUE)
d.box("v", 350, 236, 190, 42, "requireAuth: jwt.verify()|→ req.user = { id: 7 }", "orange", fs=11)
d.line([(340, 300), (104, 300)], "~200 [ your notes ]", color=GREEN)
figs["jwt-flow"] = d

# ---------- 18. capstone-lifecycle ----------
d = D(680, 360)
W, G = 100, 13
chain = [("Client|PATCH /api/notes/7", "blue"), ("helmet · cors|json · cookies", "purple"), ("noteRoutes|router.use(requireAuth)", "grey"),
         ("validate(idParam)|validate(update…)", "orange"), ("updateNote|controller", "orange"), ("Note.update|model (SQL)", "purple")]
for i, (lab, st) in enumerate(chain):
    d.box(f"k{i}", 8 + i * (W + G), 45, W, 70, lab, st, fs=10.5)
for i in range(5):
    d.arrow(f"k{i}", f"k{i+1}")
d.box("db", 573, 170, 100, 56, "MySQL|~WHERE id=? AND|~user_id=?", "green", fs=10.5)
d.arrow("k5", "db", "", sa="b", sb="t")
d.box("ok", 8, 262, 150, 56, "Response|200 / 201 / 204", "green", fs=11.5)
d.line([(623, 226), (623, 345), (83, 345), (83, 322)], "rows → controller → res.json()", color=GREEN)
d.box("eh", 200, 262, 280, 54, "errorHandler|AppError 404 · ER_DUP_ENTRY 409 · bugs 500", "red", fs=11)
d.arrow("k2", "eh", "401", sa="b", sb="t", ta=0.5, tb=0.15, color=RED, via=[(276, 240), (242, 240)])
d.arrow("k3", "eh", "400", sa="b", sb="t", ta=0.5, tb=0.5, color=RED, via=[(389, 240), (340, 240)])
d.arrow("k4", "eh", "throw", sa="b", sb="t", ta=0.5, tb=0.85, color=RED, via=[(502, 240), (438, 240)])
d.arrow("eh", "ok", "JSON error", sa="l", sb="r", color=RED)
d.text(340, 25, "One request through the finished Notes API", size=11.5, color=NOTE, italic=True)
figs["capstone-lifecycle"] = d

# ---------- 19. deploy-arch ----------
d = D(680, 270)
d.box("u", 15, 95, 115, 70, "Users|browsers, apps", "blue", fs=12)
d.region(165, 20, 350, 225, "YOUR HOST  (Render, Railway, VPS…)", INK)
d.box("px", 185, 95, 120, 70, "Proxy / load|balancer|HTTPS ends here", "grey", fs=11.5)
d.box("a1", 345, 60, 150, 58, "Node app #1|~npm start", "dark", fs=12)
d.box("a2", 345, 140, 150, 58, "Node app #2|~npm start", "dark", fs=12)
d.box("env", 185, 190, 120, 44, "Env variables|~JWT_SECRET, DB_*", "orange", fs=11)
d.box("db", 545, 50, 125, 70, "Managed DB|backups, SSL", "green", fs=12)
d.box("s3", 545, 150, 125, 70, "Object storage|uploads (S3/R2)", "purple", fs=12)
d.arrow("u", "px", "https://", color=BLUE)
d.arrow("px", "a1", "", sa="r", sb="l")
d.arrow("px", "a2", "", sa="r", sb="l")
d.arrow("a1", "db", "", sa="r", sb="l", color=GREEN)
d.arrow("a2", "db", "", sa="r", sb="l", ta=0.3, tb=0.8, color=GREEN)
d.arrow("a2", "s3", "", sa="r", sb="l", ta=0.7, color=PURPLE)
d.arrow("env", "a2", "", sa="r", sb="b", ta=0.5, tb=0.3, color=ORANGE, via=[(370, 212)])
figs["deploy-arch"] = d

for name, dd in figs.items():
    open(os.path.join(OUT, name + ".svg"), "w").write(dd.svg())
print(len(figs), "diagrams written")
