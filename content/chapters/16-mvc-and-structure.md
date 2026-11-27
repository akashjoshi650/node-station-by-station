# MVC and Project Structure

:::learn
- What MVC means (Model, View, Controller), and why it keeps code tidy
- A folder structure that scales, and what goes in each folder
- Why professional apps split `app.js` from `server.js`
- Server-side rendering with EJS views
:::

## The problem with one big file

Your API works, but `server.js` is now 600 lines: routes, SQL, validation, email sending, all mixed together. Finding anything is painful, and changing one thing breaks another.

## MVC: three jobs, three places

**MVC** splits an app into three responsibilities:

| Part | Job | In an Express API |
|---|---|---|
| **Model** | Data and the rules for storing it | Functions that run SQL (or ORM calls) |
| **View** | What the user sees | JSON for an API, or HTML templates (EJS) |
| **Controller** | Takes the request, asks the model, chooses the response | Your route handler functions |

**Routes** connect URLs to controllers.

[[fig:mvc|A request goes route → controller → model → database, and the controller sends back a view (JSON or HTML).]]

:::analogy Think of a restaurant again
- The **route** is the host who seats you at the right table.
- The **controller** is the waiter: takes your order, talks to the kitchen, brings your food. Doesn't cook.
- The **model** is the kitchen: knows the recipes and the store room (the database). Doesn't talk to customers.
- The **view** is the plating: how the food (data) is presented, as JSON or a web page.

When everyone sticks to their job, the restaurant can grow without chaos.
:::

## A structure that scales

```text
notes-api/
├── src/
│   ├── config/
│   │   ├── env.js             ← reads and checks environment variables
│   │   └── db.js              ← database connection pool
│   ├── routes/
│   │   ├── index.js           ← mounts all routers under /api
│   │   ├── auth.routes.js
│   │   └── note.routes.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   └── note.controller.js
│   ├── models/                ← SQL lives here, and only here
│   │   ├── user.model.js
│   │   └── note.model.js
│   ├── services/              ← optional: business logic shared by controllers (emails, payments)
│   ├── middleware/
│   │   ├── requireAuth.js
│   │   ├── validate.js
│   │   ├── notFound.js
│   │   └── errorHandler.js
│   ├── validators/            ← Zod schemas
│   ├── utils/                 ← AppError, small helpers
│   ├── app.js                 ← builds the Express app (no listen!)
│   └── server.js              ← starts the app (listen, connect, shutdown)
├── tests/
├── .env  /  .env.example
├── package.json
└── README.md
```

## MVC in code

### Model: only data access

```js
// src/models/note.model.js
const db = require("../config/db");

async function findAllByUser(userId, { q, limit, offset }) {
  const [rows] = await db.query(
    `SELECT id, title, body, pinned, created_at
       FROM notes
      WHERE user_id = ? AND (? IS NULL OR title LIKE CONCAT('%', ?, '%'))
      ORDER BY pinned DESC, created_at DESC
      LIMIT ? OFFSET ?`,
    [userId, q ?? null, q ?? null, limit, offset]
  );
  return rows;
}

async function create(userId, { title, body, pinned }) {
  const [result] = await db.query(
    "INSERT INTO notes (user_id, title, body, pinned) VALUES (?, ?, ?, ?)",
    [userId, title, body, pinned]
  );
  return findById(result.insertId, userId);
}

module.exports = { findAllByUser, create /* , findById, update, remove */ };
```

(You'll learn the SQL itself on the SQL line, and `db.query` in "Node meets SQL".)

### Controller: request in, response out

```js
// src/controllers/note.controller.js
const Note = require("../models/note.model");
const AppError = require("../utils/AppError");

async function listNotes(req, res) {
  const { q, page, limit } = req.valid.query;
  const notes = await Note.findAllByUser(req.user.id, { q, limit, offset: (page - 1) * limit });
  res.json({ data: notes, meta: { page, limit } });
}

async function createNote(req, res) {
  const note = await Note.create(req.user.id, req.valid.body);
  res.status(201).json(note);
}

async function getNote(req, res) {
  const note = await Note.findById(req.valid.params.id, req.user.id);
  if (!note) throw new AppError("Note not found", 404);
  res.json(note);
}

module.exports = { listNotes, createNote, getNote };
```

### Routes: URLs → middleware → controllers

```js
// src/routes/note.routes.js
const router = require("express").Router();
const requireAuth = require("../middleware/requireAuth");
const validate = require("../middleware/validate");
const s = require("../validators/note.schemas");
const c = require("../controllers/note.controller");

router.use(requireAuth);                                   // every notes route needs login
router.get("/", validate(s.listQuerySchema, "query"), c.listNotes);
router.post("/", validate(s.createNoteSchema), c.createNote);
router.get("/:id", validate(s.idParamSchema, "params"), c.getNote);

module.exports = router;
```

```js
// src/routes/index.js
const router = require("express").Router();
router.use("/auth", require("./auth.routes"));
router.use("/notes", require("./note.routes"));
module.exports = router;
```

## Splitting app.js and server.js

```js
// src/app.js — builds the app, but doesn't start it
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const routes = require("./routes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api", routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
```

```js
// src/server.js — starts it
require("dotenv").config();
const app = require("./app");
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
```

:::key Why split them?
Tests can `require("./app")` and send fake requests **without** opening a real port (station 28). And `server.js` becomes the one place for startup and shutdown logic.
:::

## The "V" for websites: EJS views

APIs send JSON, but Express can also build **HTML pages** on the server: **server-side rendering**. EJS is a simple template language: HTML with `<% %>` tags.

```bash
npm install ejs
```

```js
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.get("/notes", async (req, res) => {
  const notes = await Note.findAllByUser(req.user.id, { limit: 50, offset: 0 });
  res.render("notes", { title: "My notes", notes });     // renders views/notes.ejs
});
```

```html
<!-- views/notes.ejs -->
<h1><%= title %></h1>
<% if (notes.length === 0) { %>
  <p>No notes yet.</p>
<% } else { %>
  <ul>
    <% notes.forEach(note => { %>
      <li><strong><%= note.title %></strong> — <%= note.body %></li>
    <% }) %>
  </ul>
<% } %>
```

- `<%= value %>` prints a value **safely** (escapes HTML, preventing XSS).
- `<%- value %>` prints raw HTML: only for trusted content.
- `<% code %>` runs JavaScript without printing.

| Server-rendered pages (EJS) | JSON API + separate frontend (React) |
|---|---|
| Simple sites, admin panels, emails | Interactive apps, mobile apps sharing one backend |
| One project, fast first load, great SEO | Frontend and backend develop and deploy separately |

## Rules of thumb

- **SQL only in models.** Controllers never contain SQL.
- **`req`/`res` only in controllers and middleware.** Models and services know nothing about HTTP, so you can reuse them in scripts and tests.
- **Thin controllers**: if a controller grows past ~20 lines, move logic into a service.
- **One feature, one set of files**: `note.routes.js`, `note.controller.js`, `note.model.js`, `note.schemas.js`.

:::try Try it yourself
Restructure your books API into the folder layout above: `app.js`/`server.js`, `routes`, `controllers`, `models` (still in memory for now), `validators`, `middleware`. The behaviour should be exactly the same. Then add an EJS page at `/books` that lists them.
:::

:::quiz
Q: In MVC, where does SQL belong?
- Controllers
- Routes
- *Models
> Models own data access; controllers coordinate.

Q: Why export the app from app.js and call listen() in server.js?
- It's faster
- *Tests can import the app without starting a real server, and startup logic lives in one place
> This split is standard in professional Express projects.

Q: In EJS, which tag safely prints user content?
- <%- %>
- *<%= %>
- <% %>
> <%= escapes HTML, which prevents cross-site scripting.
:::

:::remember
- MVC: Model (data + SQL), View (JSON or HTML), Controller (request → model → response). Routes map URLs to controllers.
- Folders: config, routes, controllers, models, services, middleware, validators, utils.
- `app.js` builds the app; `server.js` starts it.
- SQL only in models; `req`/`res` only in controllers and middleware.
- EJS renders HTML on the server; `<%= %>` escapes output safely.
:::
