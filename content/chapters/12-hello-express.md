# Hello Express

:::learn
- What Express is, and your first Express server
- Routing: methods, paths, URL parameters and query strings
- The `req` and `res` helpers you'll use every day
- Serving static files and splitting routes into files with `express.Router`
:::

## What is Express?

**Express** is a small, popular library for building web servers and APIs with Node. It handles the repetitive work (matching URLs, reading bodies, sending JSON) so you can focus on what your app does. Version **5** is the current one, and that's what this guide uses.

## Your first Express server

```bash
mkdir hello-express && cd hello-express
npm init -y
npm install express
```

```js
// server.js
const express = require("express");
const app = express();

app.get("/", (req, res) => {
  res.send("Hello, Express!");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
```

```bash
node --watch server.js
```

Open `http://localhost:3000/api/health`. That's a real API endpoint.

## Routing

A **route** = an HTTP **method** + a **path** + a **handler function**.

```js
app.get("/api/notes", listNotes);          // read all
app.post("/api/notes", createNote);        // create
app.get("/api/notes/:id", getNote);        // read one
app.patch("/api/notes/:id", updateNote);   // update some fields
app.delete("/api/notes/:id", deleteNote);  // delete
app.all("/api/ping", (req, res) => res.send("pong"));   // any method
```

:::analogy Think of a reception desk
Each route is a rule at reception: "people asking to **GET /api/notes** go to room 1; people asking to **POST /api/notes** go to room 2". Express checks the rules **from top to bottom** and sends each visitor to the first matching room.
:::

Type URLs below and see which route matches and what Express puts in `req.params` and `req.query`:

[[demo:routematch]]

### URL parameters: `req.params`

A part of the path starting with `:` is a **parameter**: a placeholder that matches anything.

```js
app.get("/api/users/:userId/notes/:noteId", (req, res) => {
  console.log(req.params);   // { userId: "7", noteId: "42" } for /api/users/7/notes/42
  res.json(req.params);
});
```

:::warn Params and query values are always strings
`req.params.id` is `"42"`, not `42`. Convert with `Number(req.params.id)` and check it's valid before using it.
:::

### Query strings: `req.query`

```js
// GET /api/products?category=shoes&sort=price&page=2
app.get("/api/products", (req, res) => {
  const { category, sort = "newest", page = "1" } = req.query;
  res.json({ category, sort, page: Number(page) });
});
```

Use **params** to identify **which** thing (`/notes/42`), and **query** for **options** (filters, search, sorting, pages).

### Express 5 path rules

```js
app.get("/files/*splat", handler);          // wildcard must have a name; req.params.splat = ["a", "b.txt"]
app.get("/report{.:format}", handler);      // optional part: /report or /report.pdf
```

(Express 4 used `*` and `?` for these. If you copy old tutorials, this is the change that bites.)

## The request object: req

| Property | Holds | Example |
|---|---|---|
| `req.params` | URL parameters | `{ id: "42" }` |
| `req.query` | Query string values | `{ page: "2" }` |
| `req.body` | The parsed body (needs a parser like `express.json()`) | `{ title: "Hi" }` |
| `req.headers` | All headers (lowercase names) | `req.headers.authorization` |
| `req.get(name)` | One header | `req.get("Content-Type")` |
| `req.method` | The HTTP method | `"POST"` |
| `req.path` / `req.originalUrl` | The path / the full URL | `"/api/notes"` |
| `req.ip` | The client's IP address | `"::1"` |
| `req.cookies` | Cookies (needs `cookie-parser`) | `{ token: "…" }` |

## The response object: res

```js
res.send("text or HTML");                       // sends text, HTML or a Buffer
res.json({ id: 1 });                            // sends JSON with the right Content-Type
res.status(201).json(note);                     // set the status code, then send
res.sendStatus(204);                            // status + default text, no body
res.redirect("/login");                         // 302 redirect
res.set("Cache-Control", "no-store");           // set a header
res.cookie("theme", "dark");                    // set a cookie (station 24)
res.sendFile(path.join(__dirname, "report.pdf"));   // stream a file
res.download(filePath, "invoice.pdf");          // stream it as a download
```

:::warn One response per request
Calling `res.json()` twice in one request crashes with `ERR_HTTP_HEADERS_SENT: Cannot set headers after they are sent`. Always `return` after sending inside an `if`:
```js
if (!note) return res.status(404).json({ error: "Not found" });
res.json(note);
```
:::

## Reading JSON bodies

```js
app.use(express.json());     // parse JSON bodies for every route below this line

app.post("/api/notes", (req, res) => {
  const { title, body } = req.body;
  if (!title) return res.status(400).json({ error: "title is required" });
  res.status(201).json({ id: Date.now(), title, body });
});
```

## Serving static files

Put HTML, CSS, images and front-end JavaScript in a `public` folder:

```js
const path = require("node:path");
app.use(express.static(path.join(__dirname, "public")));
// public/index.html  → http://localhost:3000/
// public/logo.png    → http://localhost:3000/logo.png
```

## express.Router: splitting routes into files

As routes grow, group them by feature. A **Router** is a "mini app" with its own routes.

```js
// routes/notes.routes.js
const express = require("express");
const router = express.Router();

router.get("/", (req, res) => res.json([]));            // GET /api/notes
router.get("/:id", (req, res) => res.json({ id: req.params.id }));   // GET /api/notes/:id
router.post("/", (req, res) => res.status(201).json(req.body));      // POST /api/notes

module.exports = router;
```

```js
// app.js
const notesRouter = require("./routes/notes.routes");
app.use("/api/notes", notesRouter);       // every route in the router starts with /api/notes
```

Chain methods on one path with `router.route()`:

```js
router.route("/:id").get(getNote).patch(updateNote).delete(deleteNote);
```

## A 404 for unknown routes

Put this **after** all your routes; it catches anything that didn't match:

```js
app.use((req, res) => {
  res.status(404).json({ error: `Cannot ${req.method} ${req.originalUrl}` });
});
```

:::try Try it yourself
Build an Express server with:
1. `GET /api/health` → `{ status: "ok" }`.
2. `GET /api/greet/:name?lang=hi` → "Namaste, Asha!" when `lang=hi`, "Hello, Asha!" otherwise.
3. `GET /api/products?maxPrice=500` filtering a hard-coded array of products.
4. A `public/index.html` page, and a 404 handler.
Test everything with Thunder Client or your browser.
:::

:::quiz
Q: For GET /api/notes/42?sort=new, what is req.params.id?
- 42 (a number)
- *"42" (a string)
- "new"
> Params are strings; sort is in req.query.

Q: How do you send a 201 with JSON?
- res.json(201, note)
- *res.status(201).json(note)
- res.send(note).status(201)
> Set the status first, then send.

Q: You get "Cannot set headers after they are sent". Why?
- The server is down
- *Your handler sent two responses, usually a missing `return` after an early res.json()
> One request, one response.

Q: What does app.use("/api/notes", notesRouter) do?
- Creates a note
- *Mounts the router so its routes start with /api/notes
> router.get("/:id") becomes GET /api/notes/:id.
:::

:::remember
- A route = method + path + handler. Express checks routes top to bottom.
- `req.params` identifies which thing; `req.query` holds options. Both are strings.
- `res.status(code).json(data)`; one response per request (`return` early).
- `app.use(express.json())` fills `req.body`; `express.static` serves files.
- Group routes with `express.Router()` and mount them with `app.use("/prefix", router)`.
:::
