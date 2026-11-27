# Node Meets SQL

:::learn
- Connecting Node to MySQL (`mysql2`) and PostgreSQL (`pg`)
- Connection pools, and why you need one
- Placeholders: the one habit that stops SQL injection
- Running transactions from Node
- Building a real Posts API backed by a database
:::

## The big picture

Your Express app (station 12) and your database (stations 17–21) are two separate programs. A **driver** package lets Node send SQL to the database and get rows back as JavaScript objects.

| Database | Driver | Placeholder style |
|---|---|---|
| MySQL / MariaDB | `mysql2` | `?` |
| PostgreSQL | `pg` (node-postgres) | `$1, $2, $3` |
| SQLite | `better-sqlite3` | `?` |

## Connection pools

Opening a database connection is slow (a network handshake, a login). Opening one **per request** would make your API crawl, and closing them carelessly leaks connections until the database refuses new ones.

A **pool** keeps a few connections open and **lends** them to requests:

[[fig:pool|Requests borrow a connection from the pool, run their query, and hand it back. Extra requests wait in line.]]

:::analogy A bike-sharing stand
Instead of buying a new bike for every trip (slow and wasteful), you take one from the stand, ride, and put it back for the next person. If all bikes are out, you wait a moment.
:::

## MySQL with mysql2

```bash
npm install mysql2 dotenv
```

```text
# .env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=secret
DB_NAME=notes_app
```

```js
// src/config/db.js
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,        // at most 10 open connections
  waitForConnections: true,   // queue extra requests instead of failing
});

module.exports = pool;
```

```js
const pool = require("./config/db");

// SELECT: returns [rows, fields]
const [rows] = await pool.query("SELECT id, title FROM notes WHERE user_id = ?", [7]);
console.log(rows);   // [ { id: 1, title: "Learn SQL" }, ... ]

// INSERT: result.insertId is the new id
const [result] = await pool.query(
  "INSERT INTO notes (user_id, title, body) VALUES (?, ?, ?)",
  [7, "Buy milk", ""]
);
console.log(result.insertId, result.affectedRows);

// UPDATE / DELETE: affectedRows tells you if anything matched
const [del] = await pool.query("DELETE FROM notes WHERE id = ? AND user_id = ?", [42, 7]);
if (del.affectedRows === 0) throw new AppError("Note not found", 404);
```

`pool.execute()` works like `pool.query()` but uses **prepared statements** on the server (slightly faster when the same query runs many times).

## PostgreSQL with pg

```bash
npm install pg
```

```js
// src/config/db.js
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,   // postgres://user:pass@host:5432/notes_app
  max: 10,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,  // many hosts need SSL; prefer their CA cert if offered
});

module.exports = pool;
```

```js
const { rows } = await pool.query("SELECT id, title FROM notes WHERE user_id = $1", [7]);

const { rows: [note] } = await pool.query(
  "INSERT INTO notes (user_id, title, body) VALUES ($1, $2, $3) RETURNING *",
  [7, "Buy milk", ""]
);

const { rowCount } = await pool.query("DELETE FROM notes WHERE id = $1 AND user_id = $2", [42, 7]);
```

## SQL injection: the most important rule in this station

Never build SQL by **gluing user input into the string**:

```js
// ❌ DANGEROUS
const sql = `SELECT * FROM users WHERE email = '${req.body.email}'`;
```

If someone types this as their email:

```text
' OR '1'='1
```

the query becomes `SELECT * FROM users WHERE email = '' OR '1'='1'`, which is **true for every row**, and they're in. Worse inputs can delete tables.

See it happen, and see the fix:

[[demo:injection]]

```js
// ✅ SAFE: placeholders
const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [req.body.email]);
```

With placeholders, the driver sends the SQL and the values **separately**. The database treats the value as plain data, never as SQL code, whatever characters it contains.

:::key The rule
**Every** value that comes from outside (body, params, query, headers, cookies, even your own database) goes in a placeholder. No exceptions.
:::

Placeholders can only stand for **values**, not table or column names. For dynamic sorting, use an allow-list:

```js
const SORTABLE = { newest: "created_at DESC", oldest: "created_at ASC", title: "title ASC" };
const orderBy = SORTABLE[req.query.sort] || SORTABLE.newest;     // never the raw input
const [rows] = await pool.query(`SELECT * FROM notes WHERE user_id = ? ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
  [userId, limit, offset]);
```

## Transactions from Node

A transaction must run on **one** connection, so borrow one from the pool:

```js
// MySQL
async function transfer(fromId, toId, amount) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      "UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?",
      [amount, fromId, amount]
    );
    if (r.affectedRows === 0) throw new AppError("Not enough balance", 400);
    await conn.query("UPDATE accounts SET balance = balance + ? WHERE id = ?", [amount, toId]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();          // ALWAYS give the connection back
  }
}
```

```js
// PostgreSQL
const client = await pool.connect();
try {
  await client.query("BEGIN");
  // ... queries with client.query(...)
  await client.query("COMMIT");
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  client.release();
}
```

:::warn Forgetting release()
A connection that is never released never goes back to the pool. After 10 of those, every request waits forever. The `finally` block makes sure it's always released.
:::

## Building a Posts API with MySQL

### The table

```sql
CREATE TABLE posts (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  body        TEXT NOT NULL,
  published   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### The model

```js
// src/models/post.model.js
const pool = require("../config/db");

async function findAll({ q, limit, offset }) {
  const params = [];
  let where = "";
  if (q) { where = "WHERE title LIKE ?"; params.push(`%${q}%`); }    // the % go in the value
  const [rows] = await pool.query(
    `SELECT id, title, published, created_at FROM posts ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM posts ${where}`, params);
  return { rows, total };
}

async function findById(id) {
  const [rows] = await pool.query("SELECT * FROM posts WHERE id = ?", [id]);
  return rows[0] || null;
}

async function create({ title, body, published }) {
  const [r] = await pool.query("INSERT INTO posts (title, body, published) VALUES (?, ?, ?)", [title, body, published]);
  return findById(r.insertId);
}

async function update(id, fields) {
  const allowed = ["title", "body", "published"];
  const keys = Object.keys(fields).filter((k) => allowed.includes(k));
  if (keys.length === 0) return findById(id);
  const sets = keys.map((k) => `${k} = ?`).join(", ");        // column names from the allow-list only
  const [r] = await pool.query(`UPDATE posts SET ${sets} WHERE id = ?`, [...keys.map((k) => fields[k]), id]);
  return r.affectedRows ? findById(id) : null;
}

async function remove(id) {
  const [r] = await pool.query("DELETE FROM posts WHERE id = ?", [id]);
  return r.affectedRows > 0;
}

module.exports = { findAll, findById, create, update, remove };
```

### The controller and routes

```js
// src/controllers/post.controller.js
const Post = require("../models/post.model");
const AppError = require("../utils/AppError");

exports.list = async (req, res) => {
  const { q, page, limit } = req.valid.query;
  const { rows, total } = await Post.findAll({ q, limit, offset: (page - 1) * limit });
  res.json({ data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
};

exports.get = async (req, res) => {
  const post = await Post.findById(req.valid.params.id);
  if (!post) throw new AppError("Post not found", 404);
  res.json(post);
};

exports.create = async (req, res) => res.status(201).json(await Post.create(req.valid.body));

exports.update = async (req, res) => {
  const post = await Post.update(req.valid.params.id, req.valid.body);
  if (!post) throw new AppError("Post not found", 404);
  res.json(post);
};

exports.remove = async (req, res) => {
  if (!(await Post.remove(req.valid.params.id))) throw new AppError("Post not found", 404);
  res.sendStatus(204);
};
```

```js
// src/routes/post.routes.js
const router = require("express").Router();
const validate = require("../middleware/validate");
const s = require("../validators/post.schemas");
const c = require("../controllers/post.controller");

router.get("/", validate(s.listQuery, "query"), c.list);
router.post("/", validate(s.createPost), c.create);
router.get("/:id", validate(s.idParam, "params"), c.get);
router.patch("/:id", validate(s.idParam, "params"), validate(s.updatePost), c.update);
router.delete("/:id", validate(s.idParam, "params"), c.remove);

module.exports = router;
```

### Check the connection at startup

```js
// src/server.js
const pool = require("./config/db");

async function start() {
  await pool.query("SELECT 1");                 // fail fast if the database is unreachable
  app.listen(PORT, () => console.log(`API on ${PORT}`));
}
start().catch((err) => {
  console.error("Could not start:", err.message);
  process.exit(1);
});
```

## Turning database errors into good responses

| Error code | MySQL | PostgreSQL | Respond with |
|---|---|---|---|
| Duplicate unique value | `ER_DUP_ENTRY` | `23505` | 409 Conflict |
| Foreign key doesn't exist | `ER_NO_REFERENCED_ROW_2` | `23503` | 400 / 404 |
| NOT NULL violated | `ER_BAD_NULL_ERROR` | `23502` | 400 |
| Can't connect | `ECONNREFUSED` | `ECONNREFUSED` | 503, and check your .env |

Your central error handler from station 15 is the place to translate them.

:::try Try it yourself
1. Create the `posts` table in MySQL or PostgreSQL and build the Posts API above.
2. Add a `GET /api/posts?published=true` filter.
3. Add an `authors` table and return each post with its author's name using a JOIN.
4. Try the injection string from the demo against your login query, once with string gluing (on a throwaway database!) and once with placeholders.
:::

:::quiz
Q: Why use a connection pool?
- It encrypts data
- *Reusing a few open connections is much faster and safer than opening one per request
> Pools lend and reclaim connections.

Q: Which is safe?
- pool.query(`SELECT * FROM users WHERE id = ${id}`)
- *pool.query("SELECT * FROM users WHERE id = ?", [id])
> Placeholders keep values separate from SQL code.

Q: How do you safely let users choose the sort column?
- Put req.query.sort in a placeholder
- *Map it through an allow-list of known column names
> Placeholders work for values only, not identifiers.

Q: Why release() in a finally block?
- It's optional
- *So the connection returns to the pool even when an error happens
> Leaked connections eventually freeze the app.
:::

:::remember
- Drivers: `mysql2/promise` (`?`), `pg` (`$1`), `better-sqlite3` (`?`). Use a pool and share it.
- MySQL: `const [rows] = await pool.query(sql, params)`; `insertId`, `affectedRows`. Postgres: `{ rows, rowCount }` and `RETURNING`.
- **Every** outside value goes in a placeholder. Allow-list column names for dynamic SQL.
- Transactions use one borrowed connection: begin, commit, rollback on error, release in `finally`.
- Check the database at startup and translate DB error codes into 4xx responses.
:::
