/* Live demos for "Node, Station by Station". Each demo is window.Demos[name](el), where el has data-arg. */
{
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const J = (o) => esc(JSON.stringify(o, null, 2));
const $ = (el, s) => el.querySelector(s);
const $$ = (el, s) => [...el.querySelectorAll(s)];
const frame = (el, title, sub, inner) => {
  el.innerHTML = `<p class="demo-h">Live demo: ${esc(title)}</p><p class="demo-sub">${sub}</p>${inner}`;
};
const addLog = (box, tag, text) => {
  const d = document.createElement("div");
  d.innerHTML = `<span class="tag t-${tag}">${esc(tag)}</span>${text}`;
  box.prepend(d);
};
const flash = (node) => {
  if (!node) return;
  node.classList.remove("flash");
  void node.offsetWidth;
  node.classList.add("flash");
  setTimeout(() => node.classList.remove("flash"), 450);
};
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion() ? 0 : ms));
const STATUS = { 200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 409: "Conflict", 415: "Unsupported Media Type", 500: "Internal Server Error" };
const STATUS_MEANS = {
  200: "Success, here's the data.", 201: "Created. The new resource is in the body, and Location says where it lives.",
  204: "Success, and there's nothing to send back.", 400: "The client sent something invalid. Read the error message.",
  401: "Not logged in: no token or a bad one.", 404: "There's nothing at that URL (or the id doesn't exist).",
  500: "A bug on the server.",
};
const chips = (list) => `<div class="chips">${list.map((c, i) => `<button type="button" class="chip" data-chip="${i}">${esc(c.label)}</button>`).join("")}</div>`;

/* ============ a tiny in-memory Notes API, shared by two demos ============ */
function makeNotesApi({ needAuth = false } = {}) {
  const seed = () => [
    { id: 1, title: "Learn Express", body: "Routing and middleware", pinned: true, createdAt: "2026-11-01T10:00:00.000Z" },
    { id: 2, title: "Learn SQL", body: "SELECT, JOIN, GROUP BY", pinned: false, createdAt: "2026-11-02T10:00:00.000Z" },
    { id: 3, title: "Buy milk", body: "and eggs", pinned: false, createdAt: "2026-11-03T10:00:00.000Z" },
  ];
  let notes = seed(), nextId = 4;
  const res = (status, body, headers = {}) => ({ status, body, headers });
  const api = (method, url, headers, bodyText) => {
    const u = new URL(url, "http://x");
    const path = u.pathname.replace(/\/+$/, "") || "/";
    const q = Object.fromEntries(u.searchParams);
    const isJson = /application\/json/i.test(headers["Content-Type"] || "");
    let body;
    if (bodyText && isJson) {
      try { body = JSON.parse(bodyText); } catch { return res(400, { error: "Malformed JSON body" }); }
    }
    const authed = headers.Authorization === "Bearer demo-token";
    const write = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
    if (path === "/api/health" && method === "GET") return res(200, { status: "ok" });
    if (path === "/api/notes") {
      if (method === "GET") {
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 10));
        let list = notes;
        if (q.q) list = list.filter((n) => (n.title + " " + n.body).toLowerCase().includes(q.q.toLowerCase()));
        if (q.pinned !== undefined) list = list.filter((n) => n.pinned === (q.pinned === "true"));
        const sort = q.sort || "-createdAt", field = sort.replace("-", ""), dir = sort.startsWith("-") ? -1 : 1;
        if (["createdAt", "title", "id"].includes(field)) list = [...list].sort((a, b) => (a[field] > b[field] ? dir : -dir));
        const total = list.length;
        return res(200, { data: list.slice((page - 1) * limit, page * limit), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
      }
      if (method === "POST") {
        if (needAuth && !authed) return res(401, { error: "Please log in" });
        if (body === undefined) return res(400, { error: "title is required", hint: "req.body is empty. Did you send Content-Type: application/json?" });
        if (!body.title || typeof body.title !== "string" || !body.title.trim()) return res(400, { error: "Validation failed", details: { title: "Title is required" } });
        const note = { id: nextId++, title: body.title.trim(), body: typeof body.body === "string" ? body.body : "", pinned: Boolean(body.pinned), createdAt: new Date().toISOString() };
        notes.push(note);
        return res(201, note, { Location: `/api/notes/${note.id}` });
      }
    }
    const m = path.match(/^\/api\/notes\/([^/]+)$/);
    if (m && ["GET", "PATCH", "DELETE"].includes(method)) {
      if (write && needAuth && !authed) return res(401, { error: "Please log in" });
      const id = Number(m[1]);
      if (!Number.isInteger(id) || id < 1) return res(400, { error: "Validation failed", details: { id: "Expected a positive whole number" } });
      const note = notes.find((n) => n.id === id);
      if (!note) return res(404, { error: `Note ${id} not found` });
      if (method === "GET") return res(200, note);
      if (method === "DELETE") { notes = notes.filter((n) => n !== note); return res(204, null); }
      if (body === undefined) return res(400, { error: "Send a JSON body with the fields to change" });
      const keys = ["title", "body", "pinned"].filter((k) => k in body);
      if (!keys.length) return res(400, { error: "Send at least one of: title, body, pinned" });
      for (const k of keys) note[k] = k === "pinned" ? Boolean(body[k]) : String(body[k]);
      return res(200, note);
    }
    return res(404, { error: `Cannot ${method} ${u.pathname}` });
  };
  api.reset = () => { notes = seed(); nextId = 4; };
  api.notes = () => notes;
  return api;
}
const rawResponse = (r) => {
  const text = r.body === null ? "" : JSON.stringify(r.body, null, 2);
  const lines = [`HTTP/1.1 ${r.status} ${STATUS[r.status] || ""}`, "X-Powered-By: Express"];
  if (text) lines.push("Content-Type: application/json; charset=utf-8", `Content-Length: ${new TextEncoder().encode(text).length}`);
  for (const [k, v] of Object.entries(r.headers)) lines.push(`${k}: ${v}`);
  return lines.join("\n") + "\n\n" + text;
};
const statusClass = (s) => (s < 300 ? "ok" : s < 500 ? "warn" : "bad");

/* ============ SQL engine (sql.js, loaded once, works offline) ============ */
let sqlReady;
function loadSql() {
  if (!sqlReady) {
    sqlReady = new Promise((resolve, reject) => {
      const go = () => window.initSqlJs().then(resolve, reject);
      if (window.initSqlJs) return go();
      const s = document.createElement("script");
      s.src = "vendor/sql-wasm-inline.js";
      s.onload = go;
      s.onerror = () => reject(new Error("Couldn't load the SQL engine"));
      document.head.appendChild(s);
    });
    sqlReady.catch(() => { sqlReady = null; });
  }
  return sqlReady;
}
function runSql(db, sql, state) {
  const out = [];
  let current = "";
  try {
    for (const stmt of db.iterateStatements(sql)) {
      current = stmt.getSQL().trim();
      const cols = stmt.getColumnNames();
      const rows = [];
      try { while (stmt.step()) rows.push(stmt.get()); } finally { stmt.free(); }
      const kw = (current.match(/^\s*(\w+)/) || ["", ""])[1].toUpperCase();
      if (/^(BEGIN|SAVEPOINT)$/.test(kw)) state.tx = true;
      if (/^(COMMIT|END|ROLLBACK)$/.test(kw)) state.tx = false;
      out.push({ text: current, cols, rows, kw, changed: ["INSERT", "UPDATE", "DELETE", "REPLACE"].includes(kw) ? db.getRowsModified() : null });
    }
  } catch (e) {
    out.push({ text: current, error: e.message });
  }
  return out;
}
const sqlHint = (msg) => {
  const m = msg.toLowerCase();
  if (m.includes("no such table")) return "That table doesn't exist (yet). Check the spelling against the table list below.";
  if (m.includes("no such column")) return "That column doesn't exist in the table. Check the table list below, and remember text values need 'single quotes'.";
  if (m.includes("unique constraint")) return "UNIQUE stopped a duplicate value. That's the constraint doing its job.";
  if (m.includes("check constraint")) return "A CHECK rule rejected the row. The database protected your data.";
  if (m.includes("not null constraint")) return "A required (NOT NULL) column was left empty.";
  if (m.includes("foreign key")) return "That id doesn't exist in the table it points to.";
  if (m.includes("syntax error")) return "SQL couldn't read the query. Look just before the word mentioned: a missing comma, quote or bracket?";
  if (m.includes("cannot start a transaction within a transaction")) return "A transaction is already open. Run COMMIT or ROLLBACK first.";
  if (m.includes("no transaction is active")) return "There's no open transaction to commit or roll back.";
  return "";
};
const cell = (v) => (v === null ? '<i class="null">NULL</i>' : v instanceof Uint8Array ? "(binary)" : esc(v));
function resultsHtml(results) {
  if (!results.length) return '<p class="muted">Nothing to run. Type a query.</p>';
  return results.map((r, i) => {
    const label = `<div class="rq"><span>${results.length > 1 ? `#${i + 1} ` : ""}</span>${esc(r.text.length > 90 ? r.text.slice(0, 88) + "…" : r.text)}</div>`;
    if (r.error) {
      const hint = sqlHint(r.error);
      return `<div class="rbox bad">${r.text ? label : ""}<b>Error:</b> ${esc(r.error)}${hint ? `<br><span class="hint">${esc(hint)}</span>` : ""}${results.length > 1 ? '<br><span class="hint">Statements before this one already ran.</span>' : ""}</div>`;
    }
    if (r.cols.length) {
      const shown = r.rows.slice(0, 200);
      return `<div class="rbox">${label}<div class="rtable-wrap"><table class="rtable"><thead><tr>${r.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${
        shown.map((row) => `<tr>${row.map((v) => `<td>${cell(v)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${r.cols.length}" class="muted">0 rows</td></tr>`
      }</tbody></table></div><small class="muted">${r.rows.length} row${r.rows.length === 1 ? "" : "s"}${r.rows.length > 200 ? " (showing 200)" : ""}</small></div>`;
    }
    const msg = r.changed !== null ? `${r.changed} row${r.changed === 1 ? "" : "s"} ${r.kw === "INSERT" ? "inserted" : r.kw === "DELETE" ? "deleted" : "changed"}` : `${r.kw || "Statement"} done`;
    return `<div class="rbox okb">${label}✓ ${esc(msg)}</div>`;
  }).join("");
}
function schemaHtml(db) {
  try {
    const t = db.exec("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name");
    if (!t.length) return '<span class="muted">No tables yet. Create one!</span>';
    return t[0].values.map(([name]) => {
      const cols = db.exec(`PRAGMA table_info("${name.replace(/"/g, '""')}")`)[0]?.values || [];
      return `<div><b>${esc(name)}</b> <span class="muted">(${cols.map((c) => esc(c[1]) + (c[5] ? " 🔑" : "")).join(", ")})</span></div>`;
    }).join("");
  } catch { return ""; }
}

const SEED_PEOPLE = `
CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, city TEXT, age INTEGER, created_at TEXT NOT NULL);
INSERT INTO users VALUES
 (1,'Asha','asha@gmail.com','Delhi',24,'2026-01-12'),(2,'Ravi','ravi@yahoo.com','Mumbai',31,'2026-02-03'),
 (3,'Meera','meera@gmail.com','Pune',27,'2026-03-21'),(4,'Kabir','kabir@outlook.com','Delhi',19,'2026-04-02'),
 (5,'Zoya','zoya@gmail.com','Mumbai',35,'2026-05-15'),(6,'Arjun','arjun@yahoo.com','Pune',22,'2026-06-30'),
 (7,'Neha','neha@example.com','Delhi',29,'2026-08-08'),(8,'Sam','sam@example.com',NULL,17,'2026-10-01');
CREATE TABLE notes (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
INSERT INTO notes VALUES
 (1,1,'Learn SQL joins',1,'2026-10-01'),(2,1,'Groceries',0,'2026-10-03'),(3,1,'Gym plan',0,'2026-10-09'),
 (4,2,'Interview prep',1,'2026-10-04'),(5,2,'Read Clean Code',0,'2026-10-12'),(6,3,'SQL window functions',0,'2026-10-15'),
 (7,4,'Birthday gift ideas',0,'2026-10-18'),(8,5,'Project kickoff notes',1,'2026-10-20'),(9,5,'Pay rent',0,'2026-11-01'),
 (10,7,'Express middleware',0,'2026-11-05');
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL, stock INTEGER NOT NULL);
INSERT INTO products VALUES
 (1,'Wireless Mouse','Electronics',799,25),(2,'Mechanical Keyboard','Electronics',3499,8),(3,'USB-C Cable','Electronics',299,0),
 (4,'Noise-cancelling Headphones','Electronics',7999,5),(5,'Clean Code','Books',650,12),(6,'The Pragmatic Programmer','Books',899,7),
 (7,'SQL for Beginners','Books',450,0),(8,'Desk Lamp','Home',1299,10),(9,'Coffee Mug','Home',349,40),(10,'Notebook','Stationery',120,100);`;
const SEED_SHOPPING = SEED_PEOPLE + `
CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
INSERT INTO tags VALUES (1,'work'),(2,'sql'),(3,'personal'),(4,'urgent');
CREATE TABLE note_tags (note_id INTEGER NOT NULL REFERENCES notes(id), tag_id INTEGER NOT NULL REFERENCES tags(id), PRIMARY KEY (note_id, tag_id));
INSERT INTO note_tags VALUES (1,2),(1,1),(2,3),(3,3),(4,1),(4,4),(5,1),(6,2),(8,1),(8,4),(9,3),(9,4),(10,1);
CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
INSERT INTO orders VALUES (1,1,'2026-09-03'),(2,1,'2026-10-11'),(3,2,'2026-10-15'),(4,3,'2026-10-20'),(5,5,'2026-11-02'),(6,1,'2026-11-10');
CREATE TABLE order_items (order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, unit_price REAL NOT NULL, PRIMARY KEY (order_id, product_id));
INSERT INTO order_items VALUES (1,1,1,799),(1,10,3,120),(2,5,1,650),(2,6,1,899),(3,2,1,3499),(4,9,2,349),(4,7,1,450),(5,4,1,7999),(5,1,2,799),(6,8,1,1299);`;
const SEED_SHOP = `
CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), city VARCHAR(50));
CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price DECIMAL(10,2));
CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT REFERENCES customers(id), created_at DATE);
CREATE TABLE order_items (order_id INT REFERENCES orders(id), product_id INT REFERENCES products(id), quantity INT, unit_price DECIMAL(10,2), PRIMARY KEY (order_id, product_id));
INSERT INTO customers VALUES (1,'Asha','Mumbai'),(2,'Ravi','Delhi'),(3,'Meera','Pune'),(4,'John','Mumbai');
INSERT INTO products VALUES (1,'Pen','Stationery',20),(2,'Notebook','Stationery',60),(3,'Backpack','Bags',1200),(4,'Water Bottle','Kitchen',350),(5,'Lunch Box','Kitchen',450);
INSERT INTO orders VALUES (1,1,'2026-01-05'),(2,1,'2026-02-10'),(3,2,'2026-02-11'),(4,3,'2026-03-01');
INSERT INTO order_items VALUES (1,1,10,20),(1,2,2,60),(2,3,1,1200),(3,2,5,60),(3,4,1,350),(4,1,3,20),(4,4,2,350);`;

const SQL_SETS = {
  basics: {
    title: "a real SQL database in your browser",
    sub: "This is SQLite running inside the page, with <code>users</code>, <code>notes</code> and <code>products</code> tables. Click a sample or write your own, then press Run (or Ctrl+Enter). Reset brings the data back.",
    seed: SEED_PEOPLE,
    samples: [
      ["All users", "SELECT * FROM users;"],
      ["Two columns", "SELECT name, email FROM users;"],
      ["WHERE", "SELECT name, city, age FROM users\nWHERE city = 'Delhi';"],
      ["AND + sort", "SELECT name, age FROM users\nWHERE age >= 20 AND age < 30\nORDER BY age DESC;"],
      ["IN", "SELECT name, city FROM users\nWHERE city IN ('Mumbai', 'Pune');"],
      ["LIKE", "SELECT name, email FROM users\nWHERE email LIKE '%@gmail.com';"],
      ["IS NULL", "SELECT name FROM users WHERE city IS NULL;"],
      ["Top 3 prices", "SELECT name, price FROM products\nORDER BY price DESC\nLIMIT 3;"],
      ["Page 2", "SELECT id, name FROM products\nORDER BY id\nLIMIT 4 OFFSET 4;"],
      ["DISTINCT", "SELECT DISTINCT category FROM products ORDER BY category;"],
      ["Calculated", "SELECT name, price, ROUND(price * 1.18, 2) AS price_with_gst\nFROM products;"],
    ],
  },
  ddl: {
    title: "create tables and change data",
    sub: "This database starts <b>empty</b>. Run the samples in order: create a table, insert, update, delete, and try breaking the rules.",
    seed: "",
    samples: [
      ["1. CREATE TABLE", "CREATE TABLE books (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  author TEXT NOT NULL,\n  price DECIMAL(10,2) NOT NULL CHECK (price >= 0),\n  published_year INTEGER,\n  in_stock BOOLEAN NOT NULL DEFAULT 1\n);"],
      ["2. INSERT", "INSERT INTO books (title, author, price, published_year) VALUES\n  ('Clean Code', 'Robert Martin', 650, 2008),\n  ('The Pragmatic Programmer', 'Hunt & Thomas', 899, 1999),\n  ('Refactoring', 'Martin Fowler', 999, 2018),\n  ('Brave New World', 'Aldous Huxley', 299, 1932);\nSELECT * FROM books;"],
      ["3. UPDATE", "UPDATE books SET price = price * 1.10\nWHERE author = 'Martin Fowler';\nSELECT title, price FROM books;"],
      ["4. Break CHECK", "INSERT INTO books (title, author, price) VALUES ('Free?', 'Nobody', -5);"],
      ["5. Break NOT NULL", "INSERT INTO books (title, price) VALUES ('No author', 100);"],
      ["6. ALTER TABLE", "ALTER TABLE books ADD COLUMN genre TEXT;\nUPDATE books SET genre = 'Programming' WHERE published_year > 1990;\nSELECT title, genre FROM books;"],
      ["7. DELETE", "DELETE FROM books WHERE published_year < 1950;\nSELECT title, published_year FROM books;"],
      ["UPDATE without WHERE 😱", "UPDATE books SET price = 0;\nSELECT title, price FROM books;"],
      ["DROP TABLE", "DROP TABLE books;"],
    ],
  },
  joins: {
    title: "GROUP BY and JOINs",
    sub: "Tables: <code>users</code>, <code>notes</code>, <code>tags</code>, <code>note_tags</code>, <code>products</code>, <code>orders</code>, <code>order_items</code>. Open the table list below to see every column.",
    seed: SEED_SHOPPING,
    samples: [
      ["COUNT per city", "SELECT city, COUNT(*) AS users\nFROM users\nGROUP BY city\nORDER BY users DESC;"],
      ["Category stats", "SELECT category, COUNT(*) AS products,\n       ROUND(AVG(price), 2) AS avg_price,\n       MAX(price) AS most_expensive\nFROM products\nGROUP BY category;"],
      ["HAVING", "SELECT city, COUNT(*) AS users\nFROM users\nWHERE city IS NOT NULL\nGROUP BY city\nHAVING COUNT(*) >= 2;"],
      ["INNER JOIN", "SELECT n.title, u.name\nFROM notes AS n\nJOIN users AS u ON u.id = n.user_id\nORDER BY u.name;"],
      ["LEFT JOIN count", "SELECT u.name, COUNT(n.id) AS note_count\nFROM users AS u\nLEFT JOIN notes AS n ON n.user_id = u.id\nGROUP BY u.id, u.name\nORDER BY note_count DESC;"],
      ["Users with no notes", "SELECT u.name\nFROM users u\nLEFT JOIN notes n ON n.user_id = u.id\nWHERE n.id IS NULL;"],
      ["Many-to-many", "SELECT n.title, t.name AS tag\nFROM notes n\nJOIN note_tags nt ON nt.note_id = n.id\nJOIN tags t ON t.id = nt.tag_id\nORDER BY n.title;"],
      ["Order totals", "SELECT o.id AS order_id, u.name,\n       SUM(oi.quantity * oi.unit_price) AS total\nFROM orders o\nJOIN users u ON u.id = o.user_id\nJOIN order_items oi ON oi.order_id = o.id\nGROUP BY o.id, u.name\nORDER BY o.id;"],
    ],
  },
  advanced: {
    title: "CASE, subqueries, CTEs and window functions",
    sub: "Same tables as the JOINs station. These samples use the level-up tools from this station.",
    seed: SEED_SHOPPING,
    samples: [
      ["CASE", "SELECT name, price,\n  CASE\n    WHEN price < 500 THEN 'budget'\n    WHEN price < 2000 THEN 'mid-range'\n    ELSE 'premium'\n  END AS price_band\nFROM products;"],
      ["COALESCE", "SELECT name, COALESCE(city, 'Not set') AS city FROM users;"],
      ["Subquery", "SELECT name, price FROM products\nWHERE price > (SELECT AVG(price) FROM products);"],
      ["EXISTS", "SELECT u.name FROM users u\nWHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);"],
      ["CTE", "WITH order_totals AS (\n  SELECT o.id, o.user_id, SUM(oi.quantity * oi.unit_price) AS total\n  FROM orders o JOIN order_items oi ON oi.order_id = o.id\n  GROUP BY o.id, o.user_id\n)\nSELECT u.name, COUNT(*) AS orders, SUM(t.total) AS spent\nFROM order_totals t JOIN users u ON u.id = t.user_id\nGROUP BY u.id, u.name\nORDER BY spent DESC;"],
      ["RANK per category", "SELECT name, category, price,\n  RANK() OVER (PARTITION BY category ORDER BY price DESC) AS rank_in_category\nFROM products;"],
      ["Top 2 per group", "WITH ranked AS (\n  SELECT name, category, price,\n    ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) AS rn\n  FROM products\n)\nSELECT name, category, price FROM ranked WHERE rn <= 2;"],
      ["Running total", "SELECT id, created_at,\n  COUNT(*) OVER (ORDER BY created_at) AS orders_so_far\nFROM orders;"],
      ["vs category avg", "SELECT name, category, price,\n  ROUND(AVG(price) OVER (PARTITION BY category), 2) AS category_avg\nFROM products;"],
    ],
  },
  transactions: {
    title: "transactions: all or nothing",
    sub: "Two bank accounts. A <code>CHECK (balance >= 0)</code> rule stops any account going negative. Run the samples in order and watch the transaction badge.",
    seed: `CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, balance INTEGER NOT NULL CHECK (balance >= 0));
INSERT INTO accounts VALUES (1,'Asha',1000),(2,'Ravi',500);`,
    samples: [
      ["1. Balances", "SELECT * FROM accounts;"],
      ["2. Transfer 300 ✓", "BEGIN;\nUPDATE accounts SET balance = balance - 300 WHERE id = 1;\nUPDATE accounts SET balance = balance + 300 WHERE id = 2;\nCOMMIT;\nSELECT * FROM accounts;"],
      ["3. Transfer 5000 ✗", "BEGIN;\nUPDATE accounts SET balance = balance + 5000 WHERE id = 2;\nUPDATE accounts SET balance = balance - 5000 WHERE id = 1;\nCOMMIT;"],
      ["4. Look inside", "SELECT * FROM accounts;"],
      ["5. ROLLBACK", "ROLLBACK;\nSELECT * FROM accounts;"],
    ],
  },
  shop: {
    title: "the practice shop database",
    sub: "<code>customers</code>, <code>products</code>, <code>orders</code> and <code>order_items</code>, exactly as shown above. Write your answer for each question, then check it against the solution.",
    seed: SEED_SHOP,
    samples: [
      ["customers", "SELECT * FROM customers;"],
      ["products", "SELECT * FROM products;"],
      ["orders", "SELECT * FROM orders;"],
      ["order_items", "SELECT * FROM order_items;"],
    ],
  },
};

window.Demos = {
  /* ---------- 1. Event loop stepper ---------- */
  eventloop(el) {
    const P = {
      basics: {
        name: "Timers vs promises",
        code: ['console.log("A");', 'setTimeout(() => console.log("B"), 0);', 'Promise.resolve().then(() => console.log("C"));', 'console.log("D");'],
        answer: "ADCB",
        steps: [
          { line: 0, stack: ["main()"], micro: [], tasks: [], out: [], note: "The script starts: <b>main()</b> goes on the call stack." },
          { line: 1, stack: ["main()", 'console.log("A")'], out: ["A"], note: "Synchronous code runs straight away. <b>A</b> prints." },
          { line: 2, stack: ["main()", "setTimeout(…)"], tasks: ['() => log("B")'], note: "setTimeout hands the timer to Node. After 0 ms the callback waits in the <b>task queue</b>. It can't run yet: the stack is busy." },
          { line: 3, stack: ["main()", ".then(…)"], micro: ['() => log("C")'], note: "The promise is already resolved, so its callback goes in the <b>microtask queue</b>." },
          { line: 4, stack: ["main()", 'console.log("D")'], out: ["A", "D"], note: "Still synchronous: <b>D</b> prints before any callback." },
          { line: 0, stack: [], note: "The script finished and the stack is empty. The event loop checks <b>microtasks first</b>." },
          { line: 3, stack: ['() => log("C")'], micro: [], out: ["A", "D", "C"], note: "The microtask runs: <b>C</b>." },
          { line: 0, stack: [], note: "No microtasks left. Now <b>one</b> task from the task queue." },
          { line: 2, stack: ['() => log("B")'], tasks: [], out: ["A", "D", "C", "B"], note: "The timer callback finally runs: <b>B</b>. Even with 0 ms it had to wait for an empty stack and for every microtask." },
          { line: 0, stack: [], note: "Done. Output: <b>A D C B</b>." },
        ],
      },
      await: {
        name: "async / await",
        code: ['console.log("A");', 'setTimeout(() => console.log("B"), 0);', 'Promise.resolve().then(() => console.log("C"));', "(async () => {", '  console.log("E");', "  await null;", '  console.log("F");', "})();", 'console.log("G");'],
        answer: "AEGCFB",
        steps: [
          { line: 0, stack: ["main()"], micro: [], tasks: [], out: [], note: "The script starts." },
          { line: 1, stack: ["main()", 'console.log("A")'], out: ["A"], note: "<b>A</b> prints immediately." },
          { line: 2, stack: ["main()", "setTimeout(…)"], tasks: ['() => log("B")'], note: "The timer callback waits in the task queue." },
          { line: 3, stack: ["main()", ".then(…)"], micro: ['() => log("C")'], note: "C's callback goes in the microtask queue." },
          { line: 4, stack: ["main()", "async fn"], note: "Calling an async function runs its body <b>synchronously</b>, up to the first await." },
          { line: 5, stack: ["main()", "async fn", 'console.log("E")'], out: ["A", "E"], note: "So <b>E</b> prints now." },
          { line: 6, stack: ["main()"], micro: ['() => log("C")', "rest of async fn (F)"], note: "<b>await</b> pauses the function. The rest of it is queued as a microtask, <b>after</b> C." },
          { line: 9, stack: ["main()", 'console.log("G")'], out: ["A", "E", "G"], note: "Back in the main script: <b>G</b>." },
          { line: 0, stack: [], note: "Stack empty: run <b>all</b> microtasks, in order." },
          { line: 3, stack: ['() => log("C")'], micro: ["rest of async fn (F)"], out: ["A", "E", "G", "C"], note: "<b>C</b>." },
          { line: 7, stack: ["async fn (resumed)"], micro: [], out: ["A", "E", "G", "C", "F"], note: "The async function resumes after await: <b>F</b>." },
          { line: 0, stack: [], note: "Microtasks empty. Now one task." },
          { line: 2, stack: ['() => log("B")'], tasks: [], out: ["A", "E", "G", "C", "F", "B"], note: "<b>B</b>, last." },
          { line: 0, stack: [], note: "Done. Output: <b>A E G C F B</b>." },
        ],
      },
      blocking: {
        name: "Blocking the loop",
        code: ['setTimeout(() => console.log("timer"), 100);', "const end = Date.now() + 3000;", "while (Date.now() < end) {}  // 3 s of busy work", 'console.log("loop done");'],
        answer: "",
        steps: [
          { line: 0, stack: ["main()"], micro: [], tasks: [], out: [], note: "The script starts." },
          { line: 1, stack: ["main()", "setTimeout(…)"], note: "A timer for <b>100 ms</b> starts in Node, outside the stack." },
          { line: 2, stack: ["main()"], note: "We plan to stay busy for 3 seconds." },
          { line: 3, stack: ["main()", "while (…) {}"], note: "The loop runs on the one and only JavaScript thread…" },
          { line: 3, stack: ["main()", "while (…) {}"], tasks: ['() => log("timer")'], note: "100 ms have passed. The timer callback is <b>ready</b>, but the stack is still busy, so it waits. In a server, <b>every request</b> waits here too." },
          { line: 3, stack: ["main()", "while (…) {}"], note: "…1.5 seconds… still looping. Nothing else can run." },
          { line: 4, stack: ["main()", 'console.log("loop done")'], out: ["loop done"], note: "The loop ends after 3 seconds." },
          { line: 0, stack: [], note: "Finally, the stack is empty." },
          { line: 1, stack: ['() => log("timer")'], tasks: [], out: ["loop done", "timer"], note: "The 100 ms timer runs about <b>3 seconds late</b>. That's why you never block the event loop." },
          { line: 0, stack: [], note: "Done." },
        ],
      },
    };
    frame(el, "the event loop, step by step", "Pick a program, write down the order you expect, then step through it. Watch the call stack and the two queues.", `
      <div class="row"><select class="dsel" data-p>${Object.entries(P).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("")}</select>
      <label class="guess">My prediction: <input data-guess placeholder="e.g. A D C B" autocomplete="off"></label></div>
      <pre class="codel" data-code></pre>
      <div class="el-grid">
        <div class="pane"><h4>Call stack</h4><div class="stack" data-stack></div></div>
        <div class="pane"><h4>Microtask queue</h4><div class="queue" data-micro></div></div>
        <div class="pane"><h4>Task queue</h4><div class="queue" data-tasks></div></div>
        <div class="pane"><h4>Console</h4><pre class="console" data-out></pre></div>
      </div>
      <p class="el-note" data-note aria-live="polite"></p>
      <div class="row"><button class="dbtn" data-a="back">◀ Back</button><button class="dbtn pri" data-a="step">Step ▶</button><button class="dbtn" data-a="play">Play all</button><button class="dbtn" data-a="reset">Reset</button></div>`);
    let prog, states, i, timer;
    const build = () => {
      prog = P[$(el, "[data-p]").value];
      states = [];
      let prev = { line: 0, stack: [], micro: [], tasks: [], out: [] };
      for (const s of prog.steps) { prev = { ...prev, ...s }; states.push(prev); }
      i = 0;
      $(el, "[data-guess]").closest(".guess").hidden = !prog.answer;
    };
    const paint = () => {
      const s = states[i];
      $(el, "[data-code]").innerHTML = prog.code.map((ln, k) => `<span class="${s.line === k + 1 ? "on" : ""}"><i>${k + 1}</i>${esc(ln)}</span>`).join("");
      const items = (arr, cls) => arr.map((x) => `<div class="qi ${cls}">${esc(x)}</div>`).join("") || '<div class="empty">empty</div>';
      $(el, "[data-stack]").innerHTML = items([...s.stack].reverse(), "st");
      $(el, "[data-micro]").innerHTML = items(s.micro, "mi");
      $(el, "[data-tasks]").innerHTML = items(s.tasks, "ta");
      $(el, "[data-out]").textContent = s.out.join("\n");
      let note = `<b>Step ${i + 1}/${states.length}.</b> ${s.note}`;
      if (i === states.length - 1 && prog.answer) {
        const g = $(el, "[data-guess]").value.toUpperCase().replace(/[^A-Z]/g, "");
        if (g) note += g === prog.answer ? " <span class='good'>Your prediction was right!</span>" : ` <span class='badtxt'>You predicted ${esc(g.split("").join(" "))}. Step back through the parts that surprised you.</span>`;
      }
      $(el, "[data-note]").innerHTML = note;
      $(el, '[data-a="back"]').disabled = i === 0;
      $(el, '[data-a="step"]').disabled = i === states.length - 1;
    };
    const stop = () => { clearInterval(timer); timer = null; $(el, '[data-a="play"]').textContent = "Play all"; };
    $(el, "[data-p]").addEventListener("change", () => { stop(); build(); paint(); });
    el.addEventListener("click", (e) => {
      const a = e.target.closest("button")?.dataset.a;
      if (!a) return;
      if (a === "step" && i < states.length - 1) { i++; }
      if (a === "back" && i > 0) { stop(); i--; }
      if (a === "reset") { stop(); i = 0; }
      if (a === "play") {
        if (timer) { stop(); return; }
        if (i === states.length - 1) i = 0;
        e.target.textContent = "Pause";
        timer = setInterval(() => { if (i < states.length - 1) { i++; paint(); } else stop(); }, reduceMotion() ? 400 : 1300);
      }
      paint();
    });
    build(); paint();
  },

  /* ---------- 2. Raw HTTP request builder ---------- */
  requestbuilder(el) {
    const api = makeNotesApi({ needAuth: true });
    const presets = [
      { label: "List notes", m: "GET", p: "/api/notes", ct: false, auth: false, b: "" },
      { label: "Get note 2", m: "GET", p: "/api/notes/2", ct: false, auth: false, b: "" },
      { label: "Create (not logged in)", m: "POST", p: "/api/notes", ct: true, auth: false, b: '{ "title": "Call mum" }' },
      { label: "Create", m: "POST", p: "/api/notes", ct: true, auth: true, b: '{ "title": "Call mum", "pinned": true }' },
      { label: "Forgot Content-Type", m: "POST", p: "/api/notes", ct: false, auth: true, b: '{ "title": "Call mum" }' },
      { label: "Broken JSON", m: "POST", p: "/api/notes", ct: true, auth: true, b: '{ title: "oops" ' },
      { label: "Missing title", m: "POST", p: "/api/notes", ct: true, auth: true, b: '{ "body": "no title here" }' },
      { label: "Note 99", m: "GET", p: "/api/notes/99", ct: false, auth: false, b: "" },
      { label: "Delete note 3", m: "DELETE", p: "/api/notes/3", ct: false, auth: true, b: "" },
    ];
    frame(el, "build a raw HTTP request", "This is a pretend Notes API living in the page. Choose a method, path, headers and body, then send it and read the raw text going each way. Writing (POST, PATCH, DELETE) needs the Authorization header.", `
      ${chips(presets)}
      <div class="row"><select class="dsel" data-m><option>GET</option><option>POST</option><option>PATCH</option><option>DELETE</option></select>
      <input class="dinput mono grow" data-path value="/api/notes" aria-label="Path"></div>
      <div class="row"><label class="ck"><input type="checkbox" data-ct> Content-Type: application/json</label>
      <label class="ck"><input type="checkbox" data-auth> Authorization: Bearer demo-token</label></div>
      <textarea class="dta mono" data-body rows="3" placeholder="Body (for POST and PATCH), e.g. { &quot;title&quot;: &quot;Hi&quot; }" aria-label="Request body"></textarea>
      <div class="row"><button class="dbtn pri" data-a="send">Send request</button><button class="dbtn" data-a="reset">Reset the API's data</button></div>
      <div class="panes"><div class="pane"><h4>Raw request (what your client sends)</h4><pre data-req class="raw"></pre></div>
      <div class="pane"><h4>Raw response (what the server sends back)</h4><pre data-res class="raw"></pre><p class="means" data-means></p></div></div>`);
    const build = () => {
      const m = $(el, "[data-m]").value, path = $(el, "[data-path]").value.trim() || "/";
      const headers = {};
      if ($(el, "[data-ct]").checked) headers["Content-Type"] = "application/json";
      if ($(el, "[data-auth]").checked) headers.Authorization = "Bearer demo-token";
      const body = ["POST", "PATCH"].includes(m) ? $(el, "[data-body]").value : "";
      const lines = [`${m} ${path} HTTP/1.1`, "Host: api.example.com", "Accept: application/json", "User-Agent: StationDemo/1.0"];
      for (const [k, v] of Object.entries(headers)) lines.push(`${k}: ${v}`);
      if (body) lines.push(`Content-Length: ${new TextEncoder().encode(body).length}`);
      return { m, path, headers, body, raw: lines.join("\n") + "\n\n" + body };
    };
    const preview = () => { const r = build(); $(el, "[data-req]").textContent = r.raw; $(el, "[data-body]").disabled = !["POST", "PATCH"].includes(r.m); };
    const send = () => {
      const r = build();
      $(el, "[data-req]").textContent = r.raw;
      const out = api(r.m, r.path, r.headers, r.body);
      const node = $(el, "[data-res]");
      node.innerHTML = `<span class="st ${statusClass(out.status)}">${esc(rawResponse(out).split("\n")[0])}</span>\n` + esc(rawResponse(out).split("\n").slice(1).join("\n"));
      $(el, "[data-means]").innerHTML = `<b>${out.status}:</b> ${esc(STATUS_MEANS[out.status] || "")}${out.body?.hint ? " " + esc(out.body.hint) : ""}`;
      flash(node.closest(".pane"));
    };
    el.addEventListener("input", preview);
    el.addEventListener("change", preview);
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) {
        const p = presets[c.dataset.chip];
        $(el, "[data-m]").value = p.m; $(el, "[data-path]").value = p.p; $(el, "[data-ct]").checked = p.ct; $(el, "[data-auth]").checked = p.auth; $(el, "[data-body]").value = p.b;
        send(); return;
      }
      const a = e.target.closest("button")?.dataset.a;
      if (a === "send") send();
      if (a === "reset") { api.reset(); $(el, "[data-res]").textContent = "Data reset: notes 1, 2 and 3 are back."; $(el, "[data-means]").textContent = ""; }
    });
    $(el, "[data-path]").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
    preview();
  },

  /* ---------- 3. Express route matcher ---------- */
  routematch(el) {
    const routes = [
      { m: "GET", p: "/api/health" },
      { m: "GET", p: "/api/notes" },
      { m: "POST", p: "/api/notes" },
      { m: "GET", p: "/api/notes/:id" },
      { m: "DELETE", p: "/api/notes/:id" },
      { m: "GET", p: "/api/users/:userId/notes/:noteId" },
      { m: "GET", p: "/files/*splat" },
    ];
    const toRe = (p) => {
      const names = [];
      const src = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\/:(\w+)/g, (_, n) => { names.push([n, "param"]); return "/([^/]+)"; })
        .replace(/\/\*(\w+)/g, (_, n) => { names.push([n, "splat"]); return "/(.+)"; });
      return { re: new RegExp("^" + src + "/?$", "i"), names };
    };
    const samples = [["GET", "/api/notes/42"], ["GET", "/api/notes?sort=new&page=2"], ["GET", "/api/users/7/notes/42?full=true"], ["DELETE", "/api/notes/42"], ["PATCH", "/api/notes/42"], ["GET", "/files/2026/report.pdf"], ["GET", "/api/notes/42/extra"], ["GET", "/api/products?tag=a&tag=b"]];
    frame(el, "which route matches?", "These routes are registered in this order. Type a method and URL, and see which route Express picks and what lands in <code>req.params</code> and <code>req.query</code>.", `
      <pre class="codel routes" data-routes></pre>
      ${chips(samples.map(([m, u]) => ({ label: `${m} ${u}` })))}
      <div class="row"><select class="dsel" data-m><option>GET</option><option>POST</option><option>PATCH</option><option>DELETE</option></select>
      <input class="dinput mono grow" data-url value="/api/notes/42?sort=new" aria-label="URL"></div>
      <div class="panes"><div class="pane"><h4>Result</h4><div data-result></div></div>
      <div class="pane"><h4>req.params</h4><pre data-params></pre></div><div class="pane"><h4>req.query</h4><pre data-query></pre></div></div>`);
    const run = () => {
      const m = $(el, "[data-m]").value;
      let raw = $(el, "[data-url]").value.trim() || "/";
      if (!raw.startsWith("/")) raw = "/" + raw;
      const u = new URL(raw, "http://x");
      const query = {};
      for (const [k, v] of u.searchParams) query[k] = k in query ? [].concat(query[k], v) : v;
      let hit = -1, params = {};
      for (let k = 0; k < routes.length && hit < 0; k++) {
        if (routes[k].m !== m) continue;
        const { re, names } = toRe(routes[k].p);
        const mm = u.pathname.match(re);
        if (mm) {
          hit = k;
          names.forEach(([n, kind], j) => { const v = decodeURIComponent(mm[j + 1]); params[n] = kind === "splat" ? v.split("/") : v; });
        }
      }
      $(el, "[data-routes]").innerHTML = routes.map((r, k) => `<span class="${k === hit ? "on" : ""}"><i>${k + 1}</i>app.${r.m.toLowerCase()}("${esc(r.p)}", handler);</span>`).join("")
        + `<span class="${hit < 0 ? "on miss" : ""}"><i>·</i>app.use(notFound);   // nothing matched → 404</span>`;
      const samePath = routes.some((r) => toRe(r.p).re.test(u.pathname));
      $(el, "[data-result]").innerHTML = hit >= 0
        ? `<p class="good">✓ Matched route ${hit + 1}: <code>${m} ${esc(routes[hit].p)}</code></p><p class="muted">Express checked the routes top to bottom and stopped at the first match.</p>`
        : `<p class="badtxt">✗ 404 Not Found</p><p class="muted">${samePath ? `A route has this path, but not for <b>${m}</b>. The method is part of the route.` : "No route has this path. Parameters match exactly one path segment (no slashes)."}</p>`;
      $(el, "[data-params]").innerHTML = hit >= 0 ? J(params) : "—";
      $(el, "[data-query]").innerHTML = J(query);
    };
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) { const [m, u] = samples[c.dataset.chip]; $(el, "[data-m]").value = m; $(el, "[data-url]").value = u; run(); }
    });
    el.addEventListener("input", run);
    el.addEventListener("change", run);
    run();
  },

  /* ---------- 4. Middleware chain ---------- */
  middleware(el) {
    frame(el, "a request through the middleware chain", "Change the situation, then send <code>POST /api/notes</code> and watch it travel. Every step either calls <code>next()</code>, sends a response, or passes an error along.", `
      <div class="row wrap">
        <label class="ck"><input type="checkbox" data-o="token" checked> Request has a valid token</label>
        <label class="ck"><input type="checkbox" data-o="badjson"> Body is broken JSON</label>
        <label class="ck"><input type="checkbox" data-o="nonext"> logger forgets <code>next()</code></label>
        <label class="ck"><input type="checkbox" data-o="late"> <code>express.json()</code> registered after the route</label>
        <label class="ck"><input type="checkbox" data-o="bug"> Route handler has a bug</label>
      </div>
      <div class="chain" data-chain></div>
      <div class="row"><button class="dbtn pri" data-a="send">Send request</button></div>
      <div class="pane"><h4>What happened</h4><div class="log" data-log></div></div>`);
    const o = (k) => $(el, `[data-o="${k}"]`).checked;
    const order = () => {
      const base = ["helmet()", "express.json()", "logger", "requireAuth", "createNote"];
      if (o("late")) { base.splice(1, 1); base.push("express.json()"); }
      return base;
    };
    const paintChain = (active = -1, state = "") => {
      const list = order();
      $(el, "[data-chain]").innerHTML = '<div class="cn req">Request</div>' + list.map((n, k) => `<div class="cn ${k === active ? "act " + state : ""} ${n === "createNote" ? "route" : ""}">${esc(n)}</div>`).join("")
        + `<div class="cn err ${active === "err" ? "act bad" : ""}">errorHandler</div>`;
    };
    let busy = false;
    const send = async () => {
      if (busy) return;
      busy = true;
      const log = $(el, "[data-log]");
      log.innerHTML = "";
      const list = order();
      const say = (tag, t) => { const d = document.createElement("div"); d.innerHTML = `<span class="tag t-${tag}">${tag}</span>${t}`; log.append(d); };
      let err = null, parsed = false;
      for (let k = 0; k < list.length; k++) {
        const n = list[k];
        paintChain(k, "run");
        await sleep(650);
        if (n === "helmet()") { say("next", "helmet: added security headers → <code>next()</code>"); continue; }
        if (n === "express.json()") {
          if (k === list.length - 1) { say("skip", "express.json() never runs: the route already answered. Middleware only runs if the request reaches it."); break; }
          if (o("badjson")) { err = { s: 400, m: "Malformed JSON body", why: "express.json() couldn't parse the body and called <code>next(err)</code>" }; break; }
          parsed = true; say("next", 'express.json: parsed the body → <code>req.body = { title: "Hi" }</code> → <code>next()</code>'); continue;
        }
        if (n === "logger") {
          if (o("nonext")) {
            paintChain(k, "stuck");
            say("stuck", "logger printed <code>POST /api/notes</code>… and never called <code>next()</code> or sent a response.");
            await sleep(700);
            say("stuck", "⏳ The request <b>hangs</b>. The client keeps spinning until it times out. Nothing after the logger ever runs.");
            busy = false; return;
          }
          say("next", "logger: printed <code>POST /api/notes</code> → <code>next()</code>"); continue;
        }
        if (n === "requireAuth") {
          if (!o("token")) {
            paintChain(k, "stop");
            say("res", "requireAuth: no token → <code>res.status(401).json({ error: \"Please log in\" })</code>. No <code>next()</code>, so the chain <b>stops here</b>.");
            busy = false; return;
          }
          say("next", "requireAuth: token is valid → <code>req.user = { id: 7 }</code> → <code>next()</code>"); continue;
        }
        if (n === "createNote") {
          if (!parsed) { err = { s: 500, m: "Something went wrong", why: "the route ran <code>const { title } = req.body</code>, but <code>req.body</code> is <b>undefined</b> because the parser hadn't run yet → TypeError" }; break; }
          if (o("bug")) { err = { s: 500, m: "Something went wrong", why: "the route threw <code>TypeError: Note.craete is not a function</code>. Express 5 caught it" }; break; }
          paintChain(k, "done");
          say("res", "createNote: saved the note → <code>res.status(201).json(note)</code> ✓ Response sent.");
          busy = false; return;
        }
      }
      if (err) {
        say("error", `Error: ${err.why}.`);
        await sleep(500);
        paintChain("err");
        say("res", `errorHandler (4 parameters): <code>res.status(${err.s}).json({ error: "${esc(err.m)}" })</code>. Everything between the error and the handler was <b>skipped</b>.`);
      }
      busy = false;
    };
    el.addEventListener("change", () => paintChain());
    el.addEventListener("click", (e) => { if (e.target.closest("button")?.dataset.a === "send") send(); });
    paintChain();
  },

  /* ---------- 5. REST API playground ---------- */
  restapi(el) {
    const api = makeNotesApi();
    const presets = [
      { label: "GET list", m: "GET", u: "/api/notes", b: "" },
      { label: "GET one", m: "GET", u: "/api/notes/1", b: "" },
      { label: "POST create", m: "POST", u: "/api/notes", b: '{ "title": "Read about REST", "body": "nouns + methods" }' },
      { label: "PATCH pin", m: "PATCH", u: "/api/notes/2", b: '{ "pinned": true }' },
      { label: "DELETE", m: "DELETE", u: "/api/notes/3", b: "" },
      { label: "Search ?q=", m: "GET", u: "/api/notes?q=learn", b: "" },
      { label: "Page 2, 1 per page", m: "GET", u: "/api/notes?page=2&limit=1", b: "" },
      { label: "Sort by title", m: "GET", u: "/api/notes?sort=title", b: "" },
      { label: "404", m: "GET", u: "/api/notes/99", b: "" },
      { label: "400", m: "POST", u: "/api/notes", b: '{ "title": "" }' },
      { label: "Bad id", m: "GET", u: "/api/notes/abc", b: "" },
    ];
    frame(el, "a working REST API", "Click a request (or write your own) and send it. The table shows the data on the \"server\" right now, so you can see each request change it.", `
      ${chips(presets)}
      <div class="row"><select class="dsel" data-m><option>GET</option><option>POST</option><option>PATCH</option><option>DELETE</option></select>
      <input class="dinput mono grow" data-u value="/api/notes" aria-label="URL"><button class="dbtn pri" data-a="send">Send</button></div>
      <textarea class="dta mono" data-b rows="2" placeholder='JSON body for POST/PATCH, e.g. { "title": "Hi" }' aria-label="JSON body"></textarea>
      <div class="panes"><div class="pane"><h4>Response</h4><div data-status></div><pre data-out class="raw"></pre></div>
      <div class="pane"><h4>Data on the server now</h4><div data-db></div><button class="dbtn small" data-a="reset">Reset data</button></div></div>`);
    const paintDb = () => {
      $(el, "[data-db]").innerHTML = `<table class="rtable"><thead><tr><th>id</th><th>title</th><th>pinned</th></tr></thead><tbody>${api.notes().map((n) => `<tr><td>${n.id}</td><td>${esc(n.title)}</td><td>${n.pinned}</td></tr>`).join("") || '<tr><td colspan="3" class="muted">no notes</td></tr>'}</tbody></table>`;
    };
    const send = () => {
      const m = $(el, "[data-m]").value, u = $(el, "[data-u]").value.trim(), b = ["POST", "PATCH"].includes(m) ? $(el, "[data-b]").value.trim() : "";
      const r = api(m, u, b ? { "Content-Type": "application/json" } : {}, b);
      $(el, "[data-status]").innerHTML = `<span class="st ${statusClass(r.status)}">${r.status} ${STATUS[r.status]}</span> <span class="muted">${esc(STATUS_MEANS[r.status] || "")}</span>${r.headers.Location ? `<br><small class="muted">Location: ${esc(r.headers.Location)}</small>` : ""}`;
      $(el, "[data-out]").textContent = r.body === null ? "(no body)" : JSON.stringify(r.body, null, 2);
      paintDb();
      flash($(el, "[data-db]").closest(".pane"));
    };
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) { const p = presets[c.dataset.chip]; $(el, "[data-m]").value = p.m; $(el, "[data-u]").value = p.u; $(el, "[data-b]").value = p.b; send(); return; }
      const a = e.target.closest("button")?.dataset.a;
      if (a === "send") send();
      if (a === "reset") { api.reset(); paintDb(); $(el, "[data-out]").textContent = ""; $(el, "[data-status]").textContent = "Data reset."; }
    });
    $(el, "[data-u]").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
    paintDb();
  },

  /* ---------- 6. SQL playground (several data sets) ---------- */
  sql(el) {
    const set = SQL_SETS[el.dataset.arg] || SQL_SETS.basics;
    frame(el, set.title, set.sub, `
      ${chips(set.samples.map(([label]) => ({ label })))}
      <textarea class="dta mono sqlin" data-q rows="5" spellcheck="false" aria-label="SQL query">${esc(set.samples[0][1])}</textarea>
      <div class="row"><button class="dbtn pri" data-a="run" disabled>Run ▶</button><button class="dbtn" data-a="reset" disabled>Reset data</button>
      <span class="muted small">Ctrl+Enter runs</span><span class="txbadge" data-tx hidden>Transaction open: changes aren't saved until COMMIT</span></div>
      <div data-out aria-live="polite"><p class="muted">Loading the SQL engine (about 1 MB, once; it then works offline)…</p></div>
      <details class="schema"><summary>Tables in this database</summary><div data-schema></div></details>`);
    let SQL, db;
    const state = { tx: false };
    const fresh = () => {
      if (db) db.close();
      db = new SQL.Database();
      if (set.seed) db.run(set.seed);
      state.tx = false;
    };
    const paintTx = () => { $(el, "[data-tx]").hidden = !state.tx; };
    const run = () => {
      if (!db) return;
      const results = runSql(db, $(el, "[data-q]").value, state);
      $(el, "[data-out]").innerHTML = resultsHtml(results);
      $(el, "[data-schema]").innerHTML = schemaHtml(db);
      paintTx();
    };
    loadSql().then((S) => {
      SQL = S; fresh();
      $$(el, "button[data-a]").forEach((b) => (b.disabled = false));
      $(el, "[data-schema]").innerHTML = schemaHtml(db);
      if (/^\s*(SELECT|WITH)\b/i.test(set.samples[0][1])) run();
      else $(el, "[data-out]").innerHTML = '<p class="muted">Ready. Click the first sample (or press Run) to start.</p>';
    }).catch(() => {
      $(el, "[data-out]").innerHTML = '<p class="badtxt">The SQL engine couldn\'t load here. Open the guide from its website (or reload once you\'re online) to use this playground.</p>';
    });
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) { $(el, "[data-q]").value = set.samples[c.dataset.chip][1]; run(); return; }
      const a = e.target.closest("button")?.dataset.a;
      if (a === "run") run();
      if (a === "reset" && SQL) { fresh(); $(el, "[data-out]").innerHTML = '<p class="muted">Data reset to the starting tables.</p>'; $(el, "[data-schema]").innerHTML = schemaHtml(db); paintTx(); }
    });
    $(el, "[data-q]").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    });
  },

  /* ---------- 7. SQL injection ---------- */
  injection(el) {
    const SEED = `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, password TEXT, role TEXT);
INSERT INTO users VALUES (1,'admin@shop.com','S3cret!','admin'),(2,'asha@example.com','asha123','user');`;
    const presets = [
      { label: "Normal login", e: "asha@example.com", p: "asha123" },
      { label: "Wrong password", e: "asha@example.com", p: "guess" },
      { label: "Attack: ' OR 1=1 --", e: "' OR 1=1 --", p: "anything" },
      { label: "Attack: drop the table", e: "x'; DROP TABLE users; --", p: "x" },
    ];
    frame(el, "SQL injection, and the fix", "A tiny login checks <code>users</code> in a real SQLite database. (This demo stores plain passwords to keep it simple; real apps store bcrypt hashes.) Try the attacks with string gluing, then switch to placeholders.", `
      ${chips(presets)}
      <div class="row wrap"><label class="ck"><input type="radio" name="inj-mode" value="unsafe" data-mode checked> ❌ Unsafe: glue strings</label>
      <label class="ck"><input type="radio" name="inj-mode" value="safe" data-mode> ✅ Safe: placeholders</label></div>
      <div class="row"><input class="dinput mono grow" data-e value="asha@example.com" aria-label="Email" autocomplete="off"><input class="dinput mono" data-p value="asha123" aria-label="Password" autocomplete="off">
      <button class="dbtn pri" data-a="login" disabled>Log in</button><button class="dbtn" data-a="reset" disabled>Reset</button></div>
      <div class="panes"><div class="pane"><h4>What the code sends to the database</h4><pre data-sql class="raw"></pre></div>
      <div class="pane"><h4>Result</h4><div data-res><p class="muted">Loading…</p></div></div></div>`);
    const radios = $$(el, "[data-mode]");
    const group = "inj-" + Math.random().toString(36).slice(2);
    radios.forEach((r) => (r.name = group));
    let SQL, db;
    const fresh = () => { if (db) db.close(); db = new SQL.Database(); db.run(SEED); };
    const mode = () => radios.find((r) => r.checked).value;
    const login = () => {
      if (!db) return;
      const em = $(el, "[data-e]").value, pw = $(el, "[data-p]").value;
      const out = $(el, "[data-res]");
      let rows = [], error = null;
      if (mode() === "unsafe") {
        const sql = `SELECT id, email, role FROM users WHERE email = '${em}' AND password = '${pw}'`;
        $(el, "[data-sql]").innerHTML = `// const sql = \`... WHERE email = '\${email}' AND password = '\${password}'\`\n\n`
          + esc("SELECT id, email, role FROM users WHERE email = '") + `<mark>${esc(em)}</mark>` + esc("' AND password = '") + `<mark>${esc(pw)}</mark>` + esc("'");
        try { const r = db.exec(sql); rows = r[0]?.values || []; } catch (e) { error = e.message; }
      } else {
        $(el, "[data-sql]").innerHTML = esc(`// pool.query("... WHERE email = ? AND password = ?", [email, password])\n\nSELECT id, email, role FROM users WHERE email = ? AND password = ?\n\nvalues (sent separately, always treated as data):\n`) + `<mark>${esc(JSON.stringify([em, pw]))}</mark>`;
        try {
          const st = db.prepare("SELECT id, email, role FROM users WHERE email = ? AND password = ?");
          st.bind([em, pw]);
          while (st.step()) rows.push(st.get());
          st.free();
        } catch (e) { error = e.message; }
      }
      const attack = /'|--|;/.test(em + pw);
      let tableGone = false;
      try { tableGone = !db.exec("SELECT name FROM sqlite_master WHERE name = 'users'").length; } catch {}
      if (error) {
        out.innerHTML = `<p class="badtxt">Database error: ${esc(error)}</p><p class="muted">${tableGone ? "💥 The <b>users table is gone</b>. The attacker's text ran as SQL. Press Reset." : "Even an error tells an attacker your query is built from their text, so they keep trying."}</p>`;
      } else if (tableGone) {
        out.innerHTML = `<p class="badtxt">💥 The <b>users</b> table was deleted.</p><p class="muted">The <code>;</code> ended the SELECT and a second statement ran. (mysql2 refuses multiple statements unless <code>multipleStatements: true</code>, but the <code>OR 1=1</code> trick works everywhere.) Press Reset.</p>`;
      } else if (rows.length) {
        const [id, email, role] = rows[0];
        out.innerHTML = attack
          ? `<p class="badtxt">🚨 Logged in as <b>${esc(email)}</b> (${esc(role)}) without the password!</p><p class="muted"><code>OR 1=1</code> made the condition true for every row, and <code>--</code> turned the password check into a comment.</p>`
          : `<p class="good">✓ Logged in as <b>${esc(email)}</b> (${esc(role)}, id ${id}).</p>`;
      } else {
        out.innerHTML = `<p class="good">${attack && mode() === "safe" ? "🛡️ Attack blocked." : "Login failed."}</p><p class="muted">${attack && mode() === "safe" ? "With placeholders, the database looked for a user whose email is literally <code>" + esc(em) + "</code>. There isn't one." : "Wrong email or password."}</p>`;
      }
      flash(out.closest(".pane"));
    };
    loadSql().then((S) => {
      SQL = S; fresh();
      $$(el, "button[data-a]").forEach((b) => (b.disabled = false));
      $(el, "[data-res]").innerHTML = '<p class="muted">Press Log in or pick an example.</p>';
      login();
    }).catch(() => { $(el, "[data-res]").innerHTML = '<p class="badtxt">The SQL engine couldn\'t load here.</p>'; });
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) { const p = presets[c.dataset.chip]; $(el, "[data-e]").value = p.e; $(el, "[data-p]").value = p.p; login(); return; }
      const a = e.target.closest("button")?.dataset.a;
      if (a === "login") login();
      if (a === "reset" && SQL) { fresh(); $(el, "[data-res]").innerHTML = '<p class="muted">Database reset.</p>'; }
    });
    radios.forEach((r) => r.addEventListener("change", login));
  },

  /* ---------- 8. Cookie options simulator ---------- */
  cookies(el) {
    frame(el, "cookie options: sent or blocked?", "Set the options of a login cookie called <code>sid</code>, then see what the browser does in each situation.", `
      <div class="row wrap">
        <label class="ck"><input type="checkbox" data-c="httpOnly" checked> httpOnly</label>
        <label class="ck"><input type="checkbox" data-c="secure" checked> secure</label>
        <label class="ck">sameSite <select class="dsel" data-c="sameSite"><option>Strict</option><option selected>Lax</option><option>None</option></select></label>
        <label class="ck">maxAge <select class="dsel" data-c="age"><option value="session">none (session cookie)</option><option value="1h">1 hour</option><option value="7d" selected>7 days</option></select></label>
        <label class="ck">your site <select class="dsel" data-c="site"><option value="https">https://app.example.com</option><option value="local">http://localhost:3000</option><option value="http">http://app.example.com</option></select></label>
      </div>
      <div class="panes"><div class="pane"><h4>Header your server sends</h4><pre data-hdr class="raw"></pre><h4>Express code</h4><pre data-code class="raw"></pre></div>
      <div class="pane"><h4>What the browser does</h4><div data-scen></div></div></div>`);
    const v = (k) => { const n = $(el, `[data-c="${k}"]`); return n.type === "checkbox" ? n.checked : n.value; };
    const paint = () => {
      const httpOnly = v("httpOnly"), secure = v("secure"), ss = v("sameSite"), age = v("age"), site = v("site");
      const maxAge = { session: null, "1h": 3600, "7d": 604800 }[age];
      $(el, "[data-hdr]").textContent = `Set-Cookie: sid=a8f3…; Path=/${maxAge ? `; Max-Age=${maxAge}` : ""}${httpOnly ? "; HttpOnly" : ""}${secure ? "; Secure" : ""}; SameSite=${ss}`;
      const opts = [httpOnly && "httpOnly: true", secure && "secure: true", `sameSite: "${ss.toLowerCase()}"`, maxAge && `maxAge: ${age === "1h" ? "60 * 60 * 1000" : "7 * 24 * 60 * 60 * 1000"}`].filter(Boolean);
      $(el, "[data-code]").textContent = `res.cookie("sid", sessionId, {\n  ${opts.join(",\n  ")}\n});`;
      let notStored = "";
      if (ss === "None" && !secure) notStored = "Browsers <b>reject</b> SameSite=None without Secure. The cookie is never stored.";
      else if (secure && site === "http") notStored = "A <b>Secure</b> cookie can't be set over plain http. The cookie is never stored. (Turn off secure in development, or use https.)";
      const rows = [];
      const add = (label, ok, why, danger) => rows.push(`<div class="scen ${ok ? "y" : "n"} ${danger ? "danger" : ""}"><span class="mark">${ok ? "✅ sent" : "❌ blocked"}</span><div><b>${label}</b><br><small>${why}</small></div></div>`);
      if (notStored) {
        $(el, "[data-scen]").innerHTML = `<p class="badtxt">${notStored}</p>`;
        return;
      }
      add("Your page calls <code>/api/me</code> (same site)", true, "Same-site requests always carry the cookie." + (site === "local" && secure ? " (Browsers treat http://localhost as secure, so Secure cookies work there.)" : ""));
      add("Your page's JavaScript reads <code>document.cookie</code>", !httpOnly, httpOnly ? "httpOnly hides it from scripts, so an XSS attack can't steal it." : "Any script on the page, including an injected one, can read and steal it. Turn on httpOnly for login cookies.", !httpOnly);
      add("A link on google.com opens your site", ss !== "Strict", ss === "Strict" ? "Strict never sends it from another site, so the user looks logged out on arrival." : "Lax and None send it on top-level link clicks, so the user arrives logged in.");
      add("evil.com auto-submits a hidden form to your <code>POST /api/transfer</code>", ss === "None", ss === "None" ? "⚠️ The cookie goes along: a CSRF attack. Use Lax/Strict, or add CSRF tokens." : `${ss} blocks cookies on cross-site POSTs. This stops most CSRF.`, ss === "None");
      add("evil.com runs <code>fetch()</code> or loads an image from your API", ss === "None", ss === "None" ? "Only None allows this. It's needed only when your frontend and API are on different sites." : `${ss} keeps the cookie off cross-site requests.`, false);
      add("The user comes back tomorrow", age === "7d", age === "7d" ? "Still valid for 7 days." : age === "1h" ? "It expired after 1 hour: the user must log in again." : "A cookie without maxAge is deleted when the browser closes (though some browsers restore sessions).");
      $(el, "[data-scen]").innerHTML = rows.join("");
    };
    el.addEventListener("change", paint);
    paint();
  },

  /* ---------- 9. Password hashing ---------- */
  hash(el) {
    const subtle = window.crypto?.subtle;
    frame(el, "fast hash vs slow salted hash", "Hash the same password a few times with each method. Then check a login attempt against the stored hash. (Browsers have PBKDF2 built in, so the slow hash here is PBKDF2; bcrypt works the same way: salted and deliberately slow.)", `
      <div class="row"><label class="ck">Password <input class="dinput mono" data-pw value="password123" autocomplete="off"></label>
      <button class="dbtn" data-a="fast">Fast hash (SHA-256)</button><button class="dbtn pri" data-a="slow">Slow salted hash</button></div>
      <div class="pane"><h4>Hashes</h4><div class="log" data-log></div></div>
      <div class="row" style="margin-top:12px"><label class="ck">Login attempt <input class="dinput mono" data-try value="password123" autocomplete="off"></label>
      <button class="dbtn" data-a="check" disabled>Check against the last slow hash</button><button class="dbtn" data-a="speed">Measure guesses per second</button></div>
      <p data-msg class="el-note"></p>`);
    const log = $(el, "[data-log]"), msg = $(el, "[data-msg]");
    if (!subtle) { msg.innerHTML = "<span class='badtxt'>This browser blocks the crypto tools here (they need https). Open the guide from its website to try it.</span>"; return; }
    const enc = new TextEncoder();
    const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/, "");
    const ITER = 600000;
    let stored = null;
    const sha = async (pw) => subtle.digest("SHA-256", enc.encode(pw));
    const slow = async (pw, salt) => {
      const key = await subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
      return subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256);
    };
    el.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      const a = btn?.dataset.a;
      if (!a || btn.disabled) return;
      const pw = $(el, "[data-pw]").value;
      if (a === "fast") {
        const t = performance.now(); const h = await sha(pw); const ms = performance.now() - t;
        addLog(log, "fast", `<code>${hex(h).slice(0, 40)}…</code> <small>${ms.toFixed(2)} ms</small>`);
        msg.innerHTML = "Same password → <b>the same hash every time</b>. Attackers precompute hashes of common passwords and look them up instantly.";
      }
      if (a === "slow") {
        btn.disabled = true; btn.textContent = "Hashing…";
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const t = performance.now(); const h = await slow(pw, salt); const ms = performance.now() - t;
        stored = { salt, hash: hex(h) };
        addLog(log, "slow", `<code>$pbkdf2-sha256$${ITER}$${b64(salt)}$${b64(h).slice(0, 22)}…</code> <small>${ms.toFixed(0)} ms</small>`);
        msg.innerHTML = "A new random <b>salt</b> each time, so the same password gives <b>a different hash</b>. The salt and settings are stored inside the string (bcrypt's look like <code>$2b$12$…</code>).";
        btn.disabled = false; btn.textContent = "Slow salted hash";
        $(el, '[data-a="check"]').disabled = false;
      }
      if (a === "check" && stored) {
        btn.disabled = true;
        const h = hex(await slow($(el, "[data-try]").value, stored.salt));
        msg.innerHTML = h === stored.hash ? "<span class='good'>✓ Match.</span> We hashed the attempt with the <b>stored salt</b> and got the same result. That's what <code>bcrypt.compare()</code> does." : "<span class='badtxt'>✗ No match.</span> Wrong password: the hashes differ.";
        btn.disabled = false;
      }
      if (a === "speed") {
        btn.disabled = true; btn.textContent = "Measuring…";
        let t = performance.now(), n = 0;
        while (performance.now() - t < 400) { await sha("guess" + n); n++; }
        const fastPerSec = n / ((performance.now() - t) / 1000);
        t = performance.now(); await slow("guess", new Uint8Array(16)); const slowPerSec = 1000 / (performance.now() - t);
        msg.innerHTML = `On this device: about <b>${Math.round(fastPerSec).toLocaleString()}</b> SHA-256 guesses per second, but only <b>${slowPerSec.toFixed(1)}</b> slow-hash guesses per second: roughly <b>${Math.round(fastPerSec / slowPerSec).toLocaleString()}× slower</b> for an attacker. Real attackers use GPUs that are far faster, which is exactly why the slow, salted hash matters.`;
        btn.disabled = false; btn.textContent = "Measure guesses per second";
      }
    });
  },

  /* ---------- 10. JWT: sign, decode, tamper, verify ---------- */
  jwt(el) {
    const subtle = window.crypto?.subtle;
    frame(el, "make, read and tamper with a JWT", "Sign a real HS256 token, see that anyone can decode it, then try changing it.", `
      <div class="row wrap"><label class="ck">sub (user id) <input class="dinput mono" data-sub value="7" size="4"></label>
      <label class="ck">role <select class="dsel" data-role><option>user</option><option>admin</option></select></label>
      <label class="ck">expires <select class="dsel" data-exp><option value="900">in 15 minutes</option><option value="60">in 1 minute</option><option value="-60">1 minute ago</option></select></label></div>
      <div class="row"><label class="ck grow">secret <input class="dinput mono grow" data-secret value="my-long-random-secret-from-the-env-file-48-chars" autocomplete="off"></label>
      <button class="dbtn pri" data-a="sign">Sign token</button></div>
      <h4 class="mini">Token</h4>
      <div class="jwt" data-token aria-live="polite"><span class="muted">Press "Sign token".</span></div>
      <div class="row"><button class="dbtn" data-a="verify" disabled>Verify with the secret</button><button class="dbtn" data-a="tamper" disabled>Tamper: change role to admin</button><button class="dbtn" data-a="wrong" disabled>Verify with a wrong secret</button></div>
      <div class="panes"><div class="pane"><h4>Decoded header (no secret needed)</h4><pre data-h class="raw"></pre></div><div class="pane"><h4>Decoded payload (no secret needed)</h4><pre data-p class="raw"></pre></div></div>
      <p data-msg class="el-note"></p>`);
    const msg = $(el, "[data-msg]");
    if (!subtle) { msg.innerHTML = "<span class='badtxt'>This browser blocks the crypto tools here (they need https). Open the guide from its website to try it.</span>"; return; }
    const enc = new TextEncoder();
    const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const b64uJson = (o) => b64u(enc.encode(JSON.stringify(o)));
    const unb64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); };
    const sign = async (data, secret) => {
      const key = await subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      return b64u(new Uint8Array(await subtle.sign("HMAC", key, enc.encode(data))));
    };
    let token = "";
    const show = (changedPayload = false) => {
      const [h, p, s] = token.split(".");
      $(el, "[data-token]").innerHTML = `<span class="jh">${esc(h)}</span>.<span class="jp ${changedPayload ? "changed" : ""}">${esc(p)}</span>.<span class="js">${esc(s)}</span>`;
      try { $(el, "[data-h]").textContent = JSON.stringify(JSON.parse(unb64u(h)), null, 2); $(el, "[data-p]").textContent = JSON.stringify(JSON.parse(unb64u(p)), null, 2); } catch { $(el, "[data-p]").textContent = "(can't decode)"; }
      $$(el, '[data-a="verify"],[data-a="tamper"],[data-a="wrong"]').forEach((b) => (b.disabled = false));
    };
    const verify = async (secret) => {
      const [h, p, s] = token.split(".");
      const expected = await sign(`${h}.${p}`, secret);
      if (expected !== s) return "<span class='badtxt'>✗ JsonWebTokenError: invalid signature.</span> The signature doesn't match the header and payload, so the server rejects it with <b>401</b>.";
      const payload = JSON.parse(unb64u(p));
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && now >= payload.exp) return `<span class='badtxt'>✗ TokenExpiredError: jwt expired</span> ${now - payload.exp} seconds ago. The signature is fine, but the token is too old → <b>401</b>.`;
      return `<span class='good'>✓ Valid.</span> <code>req.user = { id: ${esc(payload.sub)}, role: "${esc(payload.role)}" }</code>. Expires in ${payload.exp - now} seconds.`;
    };
    el.addEventListener("click", async (e) => {
      const a = e.target.closest("button")?.dataset.a;
      if (!a) return;
      const secret = $(el, "[data-secret]").value;
      if (a === "sign") {
        const now = Math.floor(Date.now() / 1000);
        const header = { alg: "HS256", typ: "JWT" };
        const payload = { sub: $(el, "[data-sub]").value || "7", role: $(el, "[data-role]").value, iat: now, exp: now + Number($(el, "[data-exp]").value) };
        const data = `${b64uJson(header)}.${b64uJson(payload)}`;
        token = `${data}.${await sign(data, secret)}`;
        show();
        msg.innerHTML = "Signed with <code>HMAC-SHA256(header.payload, secret)</code>. Notice the payload is just encoded: anyone can read it below.";
      }
      if (!token) return;
      if (a === "verify") msg.innerHTML = await verify(secret);
      if (a === "wrong") msg.innerHTML = (await verify(secret + "x")).replace("✓ Valid.", "✓ Valid?!") + " <span class='muted'>(verified with a different secret)</span>";
      if (a === "tamper") {
        const [h, p, s] = token.split(".");
        const payload = JSON.parse(unb64u(p));
        payload.role = "admin";
        token = `${h}.${b64uJson(payload)}.${s}`;
        show(true);
        msg.innerHTML = "The payload now says <b>admin</b> (anyone can edit Base64), but the signature is the old one. Press <b>Verify</b> to see what the server says.";
      }
    });
  },
};
}
