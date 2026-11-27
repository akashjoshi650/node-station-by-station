# REST APIs

:::learn
- What REST means, in plain words
- How to name URLs, choose methods and status codes like a professional
- A complete CRUD API in Express (stored in memory)
- Pagination, filtering, sorting and search
:::

## What is REST?

**REST** (REpresentational State Transfer) is a set of **conventions** for designing web APIs. It's not a library, just an agreed way of organising URLs and methods so any developer can guess how your API works.

The core ideas:

1. Everything is a **resource** (a "thing"): users, notes, orders.
2. Each resource has a **URL** made of **nouns**: `/api/notes`, `/api/notes/42`.
3. The **HTTP method** says what to do with it: GET, POST, PATCH, DELETE.
4. Each request carries everything needed to understand it (**stateless**): the server doesn't remember previous requests, so login info travels with every request (a token or cookie).
5. Responses use proper **status codes** and usually **JSON**.

:::analogy Think of a library
The books are resources. Every book has a shelf address (`/books/42`). You don't need special words like "borrowBookNumber42"; you use a few standard actions (look at, add, update, remove) on any address. Learn the actions once, and you can use any library.
:::

[[fig:rest-map|The same resource URL with different methods means different actions.]]

## The standard routes

| Method | URL | Action | Success status |
|---|---|---|---|
| GET | `/api/notes` | List notes | 200 |
| GET | `/api/notes/42` | Get note 42 | 200 (404 if missing) |
| POST | `/api/notes` | Create a note | 201 |
| PUT | `/api/notes/42` | Replace note 42 completely | 200 |
| PATCH | `/api/notes/42` | Update some fields of note 42 | 200 |
| DELETE | `/api/notes/42` | Delete note 42 | 204 (or 200) |

### Naming rules

- **Nouns, plural**: `/api/notes`, not `/api/getNotes` or `/api/note`.
- **Nesting for ownership**: `/api/users/7/notes` = notes of user 7. Keep it to one level.
- **Lowercase, hyphens**: `/api/blog-posts`.
- **Actions that aren't CRUD**: a sub-resource or verb is OK sparingly: `POST /api/orders/42/cancel`, `POST /api/auth/login`.
- **Version** your API when it's public: `/api/v1/notes`.

## A complete CRUD API (in memory)

Try it first: send requests to a working version of this API right in the page:

[[demo:restapi]]

```js
// server.js
const express = require("express");
const app = express();
app.use(express.json());

let notes = [
  { id: 1, title: "Learn Express", body: "Routing and middleware", pinned: true, createdAt: "2026-11-01T10:00:00Z" },
  { id: 2, title: "Learn SQL", body: "SELECT, JOIN", pinned: false, createdAt: "2026-11-02T10:00:00Z" },
];
let nextId = 3;

// helper: find a note or send 404
function findNote(req, res) {
  const id = Number(req.params.id);
  const note = notes.find((n) => n.id === id);
  if (!note) res.status(404).json({ error: `Note ${req.params.id} not found` });
  return note;
}

// LIST
app.get("/api/notes", (req, res) => {
  res.json(notes);
});

// READ ONE
app.get("/api/notes/:id", (req, res) => {
  const note = findNote(req, res);
  if (note) res.json(note);
});

// CREATE
app.post("/api/notes", (req, res) => {
  const { title, body = "", pinned = false } = req.body;
  if (!title || typeof title !== "string") {
    return res.status(400).json({ error: "title is required and must be text" });
  }
  const note = { id: nextId++, title: title.trim(), body, pinned: Boolean(pinned), createdAt: new Date().toISOString() };
  notes.push(note);
  res.status(201).location(`/api/notes/${note.id}`).json(note);
});

// UPDATE SOME FIELDS
app.patch("/api/notes/:id", (req, res) => {
  const note = findNote(req, res);
  if (!note) return;
  const allowed = ["title", "body", "pinned"];          // never let clients change id or createdAt
  for (const key of allowed) {
    if (key in req.body) note[key] = req.body[key];
  }
  res.json(note);
});

// DELETE
app.delete("/api/notes/:id", (req, res) => {
  const note = findNote(req, res);
  if (!note) return;
  notes = notes.filter((n) => n.id !== note.id);
  res.sendStatus(204);
});

app.listen(3000, () => console.log("http://localhost:3000"));
```

:::warn Never trust req.body blindly
`Object.assign(note, req.body)` would let a client change `id`, `userId` or `isAdmin`. Always pick the fields that are **allowed** to change ("allow-listing"). Station 15 adds proper validation.
:::

### PUT vs PATCH

- **PUT** replaces the **whole** resource: fields you don't send are reset or removed.
- **PATCH** changes **only** the fields you send. Most real APIs use PATCH for edits.

## Pagination, filtering, sorting and search

Never return 50,000 rows at once. Let clients ask for a **page**:

```text
GET /api/notes?page=2&limit=10&q=sql&sort=-createdAt&pinned=true
```

```js
app.get("/api/notes", (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));   // cap it!
  const q = (req.query.q || "").toLowerCase();

  let result = notes;
  if (q) result = result.filter((n) => (n.title + " " + n.body).toLowerCase().includes(q));      // search
  if (req.query.pinned !== undefined) result = result.filter((n) => n.pinned === (req.query.pinned === "true"));   // filter

  const sort = req.query.sort || "-createdAt";                                  // "-" = descending
  const field = sort.replace("-", "");
  const dir = sort.startsWith("-") ? -1 : 1;
  result = [...result].sort((a, b) => (a[field] > b[field] ? dir : -dir));

  const total = result.length;
  const data = result.slice((page - 1) * limit, page * limit);

  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});
```

The response shape tells the frontend everything it needs to show "Page 2 of 7":

```json
{
  "data": [ { "id": 12, "title": "..." } ],
  "meta": { "page": 2, "limit": 10, "total": 67, "totalPages": 7 }
}
```

:::tip Offset vs cursor pagination
`page` + `limit` (**offset** pagination) is simple and great for most apps. For infinite feeds with fast-changing data, **cursor** pagination (`?after=lastSeenId`) is faster and never skips or repeats items.
:::

## Consistent responses

Pick one style and use it everywhere:

```json
// success (list)
{ "data": [...], "meta": { "page": 1, "total": 42 } }

// success (one)
{ "id": 7, "title": "..." }

// error
{ "error": "Note 99 not found" }

// validation error
{ "error": "Validation failed", "details": { "title": "Title is required" } }
```

## Testing your API

- **Thunder Client / REST Client / Postman**: send requests and save them in collections.
- **curl** in the terminal: `curl -i http://localhost:3000/api/notes`.
- A `requests.http` file with the REST Client extension (great for keeping example requests in your repo):

```http
### list
GET http://localhost:3000/api/notes?page=1&limit=5

### create
POST http://localhost:3000/api/notes
Content-Type: application/json

{ "title": "Buy milk" }
```

:::try Try it yourself
Build a REST API for **books** with `title`, `author`, `year`, `read` (true/false):
1. All 5 CRUD routes with correct status codes.
2. `GET /api/books?author=&read=&page=&limit=` with search, filter and pagination.
3. Return 400 for a missing title or a non-numeric year, and 404 for unknown ids.
4. Save your test requests in a `requests.http` file.
:::

:::quiz
Q: Which URL is RESTful for "get the orders of customer 9"?
- /api/getOrders?customer=9
- *GET /api/customers/9/orders
- POST /api/orders/fetch
> Nouns for resources, methods for actions, nesting for ownership.

Q: What should POST /api/notes return when it succeeds?
- 200 and nothing
- *201 Created and the new note
- 204
> 201 + the created resource (and often a Location header).

Q: PATCH vs PUT?
- They're identical
- *PATCH changes only the sent fields; PUT replaces the whole resource
> Most edit forms use PATCH.

Q: Why cap the `limit` query parameter (e.g. at 100)?
- To make the code shorter
- *So a client can't request millions of rows and overload the server
> Always put upper limits on anything a client controls.
:::

:::remember
- REST = resources as noun URLs + HTTP methods + status codes + JSON, stateless.
- GET list/one 200, POST 201, PATCH/PUT 200, DELETE 204; 400 bad input, 404 missing.
- Allow-list the fields a client may change; never copy `req.body` blindly.
- Paginate with page + limit (capped), filter and search with query parameters, return `{ data, meta }`.
- Keep one consistent response and error shape.
:::
