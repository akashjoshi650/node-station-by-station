# Capstone: Build a Notes API

:::learn
- Build a complete, secure REST API from an empty folder, one file at a time
- Use everything from the course together: Express 5, middleware, Zod, MySQL, bcrypt, JWT, roles, MVC
- Test every endpoint, including the ones that should fail
- Ideas to extend it into a portfolio project
:::

This is the station where it all clicks. Type the code yourself instead of copying it: your fingers learn things your eyes skip.

## What we're building

A **Notes API**: people register, log in, and manage their own private notes. Admins can see every user and how many notes they have.

| Method | Endpoint | Who | Does |
|---|---|---|---|
| GET | `/api/health` | anyone | Is the server alive? |
| POST | `/api/auth/register` | anyone | Create an account, get a token |
| POST | `/api/auth/login` | anyone | Log in, get a token |
| POST | `/api/auth/logout` | anyone | Clear the cookie |
| GET | `/api/auth/me` | logged in | Who am I? |
| GET | `/api/notes?q=&page=&limit=` | logged in | My notes: search, paginate, pinned first |
| POST | `/api/notes` | logged in | Create a note |
| GET | `/api/notes/:id` | owner | Read one note |
| PATCH | `/api/notes/:id` | owner | Change some fields |
| DELETE | `/api/notes/:id` | owner | Delete it |
| GET | `/api/users` | admin | All users with their note counts |

[[fig:capstone-lifecycle|The life of one request in the finished app: global middleware, the router, route middleware, the controller, the model, MySQL, and back. Any error jumps to the error handler.]]

## The finished folder

```text
notes-api/
├── schema.sql
├── .env.example        ← committed (fake values)
├── .env                ← NOT committed (real values)
├── .gitignore
├── package.json
└── src/
    ├── config/db.js
    ├── utils/AppError.js
    ├── validators/schemas.js
    ├── middleware/validate.js
    ├── middleware/auth.js
    ├── middleware/errorHandler.js
    ├── models/userModel.js
    ├── models/noteModel.js
    ├── controllers/authController.js
    ├── controllers/noteController.js
    ├── controllers/userController.js
    ├── routes/authRoutes.js
    ├── routes/noteRoutes.js
    ├── routes/userRoutes.js
    ├── app.js
    └── server.js
```

## Step 1: create the project

```bash
mkdir notes-api && cd notes-api
npm init -y
npm install express mysql2 bcryptjs jsonwebtoken cookie-parser helmet cors zod express-rate-limit
mkdir -p src/config src/utils src/validators src/middleware src/models src/controllers src/routes
```

(Windows PowerShell: `mkdir src/config, src/utils, src/validators, src/middleware, src/models, src/controllers, src/routes`.)

:::tip Two small choices
- **bcryptjs** is pure JavaScript with the same API as bcrypt, so there's nothing to compile on Windows.
- We use Node's built-in `--env-file` and `--watch` (Node 20.6+), so you don't need `dotenv` or `nodemon`.
:::

Edit `package.json` so it uses ES Modules (`import`/`export`) and has run scripts:

```json
{
  "name": "notes-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "node --watch --env-file=.env src/server.js",
    "start": "node --env-file=.env src/server.js"
  }
}
```

(Keep the `dependencies` block npm wrote for you.)

`.gitignore`:

```text
node_modules
.env
uploads
```

## Step 2: the database

Save as `schema.sql` and run it once: `mysql -u root -p < schema.sql`, or paste it into MySQL Workbench.

```sql
-- schema.sql: run once. WARNING: the first line deletes an existing notes_api database.
DROP DATABASE IF EXISTS notes_api;
CREATE DATABASE notes_api;
USE notes_api;

CREATE TABLE users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE notes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  title       VARCHAR(200) NOT NULL,
  content     TEXT NOT NULL,
  pinned      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notes_user (user_id)
);
```

## Step 3: configuration

`.env.example` (commit this), then copy it to `.env` and put in your real values:

```text
PORT=3000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=notes_api

# generate with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=replace-with-a-long-random-string
JWT_EXPIRES_IN=1h
```

```js
// src/config/db.js: one shared connection pool for the whole app
import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

export async function checkDatabase() {
  const conn = await pool.getConnection();
  await conn.ping();
  conn.release();
}
```

```js
// src/utils/AppError.js: an Error that knows its HTTP status code
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}
```

## Step 4: validation rules

Validation runs **before** any database work, so bad input never reaches SQL.

```js
// src/validators/schemas.js
import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),          // bcrypt only uses the first 72 bytes
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().max(10000).default(""),
  pinned: z.boolean().default(false),
});

// no defaults here: a PATCH must change only the fields the client sent
export const updateNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().max(10000).optional(),
    pinned: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Send at least one field" });

export const listNotesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),      // "2" from the URL becomes 2
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const idParam = z.object({
  id: z.coerce.number().int().positive(),
});
```

```js
// src/middleware/validate.js: check body / query / params against a schema
export const validate = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return res.status(400).json({
      error: "Validation failed",
      details: result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }
  // Express 5 makes req.query read-only, so keep the clean data in req.valid
  req.valid = { ...req.valid, [source]: result.data };
  next();
};
```

## Step 5: auth and error middleware

```js
// src/middleware/auth.js: who are you? (authentication) and may you? (authorization)
import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  const header = req.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : req.cookies?.token;
  if (!token) return res.status(401).json({ error: "Not authenticated" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch (err) {
    const message = err.name === "TokenExpiredError" ? "Token expired" : "Invalid token";
    res.status(401).json({ error: message });
  }
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ error: "Forbidden" });
  next();
};
```

```js
// src/middleware/errorHandler.js: the last two middleware in app.js
export function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

// four parameters = an error handler
export function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
  if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That value is already taken" });

  const status = err.statusCode || 500;
  if (status >= 500) console.error(err);

  res.status(status).json({
    error: status >= 500 && process.env.NODE_ENV === "production" ? "Internal Server Error" : err.message,
  });
}
```

## Step 6: models (SQL only)

Models never touch `req` or `res`. Every query uses `?` placeholders.

```js
// src/models/userModel.js
import { pool } from "../config/db.js";

const PUBLIC_COLUMNS = "id, name, email, role, created_at";

export const User = {
  async findById(id) {
    const [rows] = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ?`, [id]);
    return rows[0] ?? null;
  },

  // only login uses this: it's the one query that returns password_hash
  async findByEmailWithPassword(email) {
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    return rows[0] ?? null;
  },

  async create({ name, email, passwordHash }) {
    const [result] = await pool.query(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, passwordHash]
    );
    return this.findById(result.insertId);
  },

  async findAllWithNoteCounts() {
    const [rows] = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, COUNT(n.id) AS note_count
      FROM users u
      LEFT JOIN notes n ON n.user_id = u.id
      GROUP BY u.id, u.name, u.email, u.role
      ORDER BY u.id`);
    return rows.map((u) => ({ ...u, note_count: Number(u.note_count) }));
  },
};
```

```js
// src/models/noteModel.js
import { pool } from "../config/db.js";

const COLUMNS = "id, title, content, pinned, created_at, updated_at";

// MySQL stores BOOLEAN as 0/1, so turn it back into true/false
const toNote = (row) => (row ? { ...row, pinned: Boolean(row.pinned) } : null);

export const Note = {
  async listForUser(userId, { q, limit, offset }) {
    let where = "WHERE user_id = ?";
    const params = [userId];
    if (q) {
      where += " AND (title LIKE ? OR content LIKE ?)";
      params.push(`%${q}%`, `%${q}%`);
    }
    const [rows] = await pool.query(
      `SELECT ${COLUMNS} FROM notes ${where}
       ORDER BY pinned DESC, updated_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM notes ${where}`, params);
    return { notes: rows.map(toNote), total: Number(total) };
  },

  async findForUser(id, userId) {
    const [rows] = await pool.query(`SELECT ${COLUMNS} FROM notes WHERE id = ? AND user_id = ?`, [id, userId]);
    return toNote(rows[0]);
  },

  async create(userId, { title, content, pinned }) {
    const [result] = await pool.query(
      "INSERT INTO notes (user_id, title, content, pinned) VALUES (?, ?, ?, ?)",
      [userId, title, content, pinned]
    );
    return this.findForUser(result.insertId, userId);
  },

  async update(id, userId, changes) {
    const allowed = ["title", "content", "pinned"];            // column names can't be placeholders
    const fields = Object.keys(changes).filter((key) => allowed.includes(key));
    if (fields.length > 0) {
      const setClause = fields.map((f) => `${f} = ?`).join(", ");
      await pool.query(
        `UPDATE notes SET ${setClause} WHERE id = ? AND user_id = ?`,
        [...fields.map((f) => changes[f]), id, userId]
      );
    }
    return this.findForUser(id, userId);
  },

  async remove(id, userId) {
    const [result] = await pool.query("DELETE FROM notes WHERE id = ? AND user_id = ?", [id, userId]);
    return result.affectedRows > 0;
  },
};
```

:::key The most important line in the project
`WHERE id = ? AND user_id = ?` is the **authorization check**. Without `AND user_id = ?`, any logged-in user could read anyone's note by changing the id in the URL (IDOR, station 25).
:::

## Step 7: controllers

Thin: read the validated input, call the model, send the response. In Express 5, a thrown `AppError` or a failed `await` goes straight to the error handler, so there's no try/catch.

```js
// src/controllers/authController.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/userModel.js";
import { AppError } from "../utils/AppError.js";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" };

function createToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1h",
  });
}

// send the token both ways: an httpOnly cookie (browsers) and JSON (mobile apps, Postman)
function sendAuth(res, status, user) {
  const token = createToken(user);
  res.cookie("token", token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 1000 });
  res.status(status).json({ user, token });
}

export async function register(req, res) {
  const { name, email, password } = req.valid.body;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });   // duplicate email → 409 in errorHandler
  sendAuth(res, 201, user);
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const row = await User.findByEmailWithPassword(email);
  const ok = row && (await bcrypt.compare(password, row.password_hash));
  if (!ok) throw new AppError("Invalid email or password", 401);   // same message either way

  const { password_hash, ...user } = row;                          // never send the hash
  sendAuth(res, 200, user);
}

export function logout(req, res) {
  res.clearCookie("token", COOKIE_OPTIONS);
  res.json({ message: "Logged out" });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError("User no longer exists", 401);
  res.json({ user });
}
```

```js
// src/controllers/noteController.js
import { Note } from "../models/noteModel.js";
import { AppError } from "../utils/AppError.js";

export async function listNotes(req, res) {
  const { q, page, limit } = req.valid.query;
  const { notes, total } = await Note.listForUser(req.user.id, { q, limit, offset: (page - 1) * limit });
  res.json({ data: notes, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

export async function getNote(req, res) {
  const note = await Note.findForUser(req.valid.params.id, req.user.id);
  if (!note) throw new AppError("Note not found", 404);
  res.json(note);
}

export async function createNote(req, res) {
  const note = await Note.create(req.user.id, req.valid.body);
  res.status(201).location(`/api/notes/${note.id}`).json(note);
}

export async function updateNote(req, res) {
  const { id } = req.valid.params;
  const existing = await Note.findForUser(id, req.user.id);
  if (!existing) throw new AppError("Note not found", 404);
  res.json(await Note.update(id, req.user.id, req.valid.body));
}

export async function deleteNote(req, res) {
  const deleted = await Note.remove(req.valid.params.id, req.user.id);
  if (!deleted) throw new AppError("Note not found", 404);
  res.sendStatus(204);
}
```

```js
// src/controllers/userController.js: admin only
import { User } from "../models/userModel.js";

export async function listUsers(req, res) {
  res.json(await User.findAllWithNoteCounts());
}
```

## Step 8: routes

```js
// src/routes/authRoutes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as auth from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { registerSchema, loginSchema } from "../validators/schemas.js";

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });   // slows down password guessing

router.post("/register", authLimiter, validate(registerSchema), auth.register);
router.post("/login", authLimiter, validate(loginSchema), auth.login);
router.post("/logout", auth.logout);
router.get("/me", requireAuth, auth.me);

export default router;
```

```js
// src/routes/noteRoutes.js
import { Router } from "express";
import * as notes from "../controllers/noteController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createNoteSchema, updateNoteSchema, listNotesQuery, idParam } from "../validators/schemas.js";

const router = Router();
router.use(requireAuth);                     // every route below needs a logged-in user

router.get("/", validate(listNotesQuery, "query"), notes.listNotes);
router.post("/", validate(createNoteSchema), notes.createNote);
router.get("/:id", validate(idParam, "params"), notes.getNote);
router.patch("/:id", validate(idParam, "params"), validate(updateNoteSchema), notes.updateNote);
router.delete("/:id", validate(idParam, "params"), notes.deleteNote);

export default router;
```

```js
// src/routes/userRoutes.js
import { Router } from "express";
import { listUsers } from "../controllers/userController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.get("/", requireAuth, requireRole("admin"), listUsers);

export default router;
```

## Step 9: the app and the server

```js
// src/app.js: builds the app (no listen() here, so tests can import it)
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/authRoutes.js";
import noteRoutes from "./routes/noteRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();

// 1. global middleware, in this order
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// 2. routes
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/users", userRoutes);

// 3. 404 + error handler, always last
app.use(notFound);
app.use(errorHandler);

export default app;
```

```js
// src/server.js: check config and the database, then start
import app from "./app.js";
import { pool, checkDatabase } from "./config/db.js";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing: copy .env.example to .env and fill it in");
  process.exit(1);
}

try {
  await checkDatabase();                      // top-level await works in ES Modules
  console.log("Connected to MySQL");
} catch (err) {
  console.error("Could not connect to MySQL:", err.message);
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3000;
const server = app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));

// close cleanly on Ctrl+C or when the host stops the app
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
```

## Step 10: run it

```bash
npm run dev
# Connected to MySQL
# API listening on http://localhost:3000
```

If it doesn't start, station 31 has every common error and its fix.

## Step 11: try every endpoint

Use Thunder Client, Postman, or curl (on Windows, use Git Bash for these commands).

```bash
# 1. Register: copy the "token" from the response
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Asha","email":"asha@example.com","password":"password123"}'

TOKEN="paste-the-token-here"

# 2. Who am I?
curl http://localhost:3000/api/auth/me -H "Authorization: Bearer $TOKEN"

# 3. Create notes
curl -X POST http://localhost:3000/api/notes -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Learn SQL joins","content":"LEFT vs INNER"}'
curl -X POST http://localhost:3000/api/notes -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Groceries","content":"milk, eggs","pinned":true}'

# 4. List, search, paginate
curl "http://localhost:3000/api/notes" -H "Authorization: Bearer $TOKEN"
curl "http://localhost:3000/api/notes?q=sql" -H "Authorization: Bearer $TOKEN"
curl "http://localhost:3000/api/notes?page=1&limit=1" -H "Authorization: Bearer $TOKEN"

# 5. Update one field, then delete
curl -X PATCH http://localhost:3000/api/notes/1 -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"pinned":true}'
curl -i -X DELETE http://localhost:3000/api/notes/1 -H "Authorization: Bearer $TOKEN"
```

### Now break it on purpose

A professional checks the failures as carefully as the successes:

| Try this | Expected |
|---|---|
| Register the same email twice | **409** |
| Register with `"password":"short"` | **400** with a details list |
| Log in with the wrong password | **401** Invalid email or password |
| `GET /api/notes` with no token | **401** |
| Register a second user and GET the first user's note id | **404** (it's not yours) |
| `GET /api/notes/abc` | **400** (id must be a number) |
| `GET /api/notes?limit=500` | **400** (max 100) |
| `PATCH` with an empty body `{}` | **400** |
| Send broken JSON: `-d '{bad'` | **400** Malformed JSON body |
| `GET /api/users` as a normal user | **403** |
| Run `UPDATE users SET role='admin' WHERE id=1;` in MySQL, log in again, `GET /api/users` | **200** with note counts |

:::tip Why log in again after making yourself admin?
The role is inside the JWT, which was signed **before** the change. The old token still says "user" until it expires. That's the JWT trade-off from station 25, seen for real.
:::

## Step 12: extend it (this is where confidence comes from)

Pick a few. Each one uses a station you've already done:

1. **Tests** (station 28): `npm i -D jest supertest`, a test database, and tests for every row of the "break it" table.
2. **Tags** (station 19): a `tags` table, a `note_tags` join table, `POST /api/notes/:id/tags`, and `GET /api/notes?tag=work`.
3. **Soft delete and trash** (station 18): `deleted_at`, `GET /api/notes/trash`, `POST /api/notes/:id/restore`.
4. **Sorting** (station 22): `?sort=newest|oldest|title` through an allow-list.
5. **Change password** and **delete my account**, both requiring the current password.
6. **Refresh tokens** with rotation (station 25).
7. **Attachments** with multer and Cloudinary/S3 (station 27).
8. **Logging and graceful shutdown** with pino (station 27).
9. **Prisma version** (station 23): rebuild the models with Prisma and compare.
10. **A frontend**: a small React app that logs in and manages notes with `credentials: "include"`.
11. **Deploy it** (station 30) and put the live URL in your README and résumé.

:::remember
- Build order: schema → config → validation → middleware → models → controllers → routes → app → server.
- Validate first, check ownership in every query (`AND user_id = ?`), never return password hashes.
- Thin controllers, SQL only in models, one central error handler, and `app.js` separate from `server.js`.
- Test the failures (400, 401, 403, 404, 409) as carefully as the successes.
- Extend it, test it, deploy it: that's a portfolio project.
:::
