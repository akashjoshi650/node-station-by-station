# Errors and Validation

:::learn
- The two kinds of errors: expected (bad input) and unexpected (bugs)
- How Express 5 catches errors in async routes
- A professional setup: an `AppError` class, a 404 handler and one central error handler
- Validating input with Zod, as reusable middleware
:::

A beginner's API works when everything goes right. A professional API **behaves well when things go wrong**: wrong input, missing records, a database that's down.

## Two kinds of errors

| | Operational (expected) | Programmer (bugs) |
|---|---|---|
| Examples | Invalid email, note not found, wrong password, duplicate username | `undefined is not a function`, typo in SQL, forgot `await` |
| Who caused it | The client or the situation | Your code |
| Response | A clear 4xx message | A generic 500 "Something went wrong" (log the details for yourself) |
| Fix | Nothing to fix; it's normal | Fix the code |

:::key Never show stack traces to users
Error details like SQL messages or file paths help attackers. Send a friendly message to the client, and log the full details on the server.
:::

## How errors reach the error handler

```js
// 1. Throwing inside a route (sync)
app.get("/a", (req, res) => {
  throw new Error("Boom");                // Express catches it → error handler
});

// 2. Calling next(err)
app.get("/b", (req, res, next) => {
  next(new Error("Boom"));                // → error handler
});

// 3. A rejected Promise in an async route (Express 5 handles this for you)
app.get("/c", async (req, res) => {
  const note = await Note.findById(req.params.id);   // if this rejects → error handler
  res.json(note);
});
```

:::tip Express 4 needed a helper here
In Express 4, an error inside an `async` route was **not** caught, so tutorials wrap handlers in `asyncHandler(fn)` or use the `express-async-errors` package. In Express 5 you can delete those wrappers.
:::

## Step 1: an AppError class

```js
// utils/AppError.js
class AppError extends Error {
  constructor(message, statusCode = 400, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;              // e.g. which fields failed validation
    this.isOperational = true;           // "expected" error, safe to show
  }
}
module.exports = AppError;
```

Now any code can stop a request with a clear reason:

```js
const note = await Note.findById(id);
if (!note) throw new AppError("Note not found", 404);
if (note.userId !== req.user.id) throw new AppError("You can't edit this note", 403);
```

## Step 2: a 404 handler for unknown routes

```js
// middleware/notFound.js
module.exports = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};
```

## Step 3: one central error handler

```js
// middleware/errorHandler.js
module.exports = (err, req, res, next) => {
  // Translate some well-known errors into friendly ones
  if (err.type === "entity.parse.failed") err = new AppError("Invalid JSON in request body", 400);
  if (err.code === "ER_DUP_ENTRY" || err.code === "23505") err = new AppError("That value already exists", 409);   // MySQL / PostgreSQL
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") err = new AppError("Invalid or expired token", 401);

  const status = err.statusCode || 500;

  if (status >= 500) console.error(err);          // log real bugs with the stack trace

  res.status(status).json({
    error: err.isOperational ? err.message : "Something went wrong",
    ...(err.details && { details: err.details }),
    ...(process.env.NODE_ENV === "development" && status >= 500 && { stack: err.stack }),
  });
};
```

```js
// app.js — the order matters
app.use(express.json());
app.use("/api/notes", noteRoutes);
app.use(notFound);        // after all routes
app.use(errorHandler);    // very last
```

Every error, from any route, now produces the same clean JSON shape.

## Validation with Zod

**Validation** means checking that input has the right shape **before** you use it. Never trust what the client sends: it might be missing, the wrong type, too long, or malicious.

**Zod** lets you describe valid data as a **schema** and check it in one line.

```bash
npm install zod
```

```js
// validators/note.schemas.js
const { z } = require("zod");

const createNoteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  body: z.string().max(10_000).optional().default(""),
  pinned: z.boolean().optional().default(false),
});

const updateNoteSchema = createNoteSchema.partial()                     // every field optional
  .refine((data) => Object.keys(data).length > 0, "Send at least one field to update");

const idParamSchema = z.object({ id: z.coerce.number().int().positive() });   // "42" → 42

const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = { createNoteSchema, updateNoteSchema, idParamSchema, listQuerySchema };
```

### A reusable validation middleware

```js
// middleware/validate.js
const AppError = require("../utils/AppError");

// usage: validate(schema, "body" | "params" | "query")
module.exports = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = {};
    for (const issue of result.error.issues) details[issue.path.join(".") || source] = issue.message;
    return next(new AppError("Validation failed", 400, details));
  }
  req.valid = { ...req.valid, [source]: result.data };    // cleaned, converted values
  next();
};
```

```js
// routes/note.routes.js
router.get("/", validate(listQuerySchema, "query"), listNotes);
router.post("/", validate(createNoteSchema), createNote);
router.patch("/:id", validate(idParamSchema, "params"), validate(updateNoteSchema), updateNote);
```

```js
// controllers: use the validated, typed values
async function createNote(req, res) {
  const { title, body, pinned } = req.valid.body;     // already trimmed, defaults applied
  // ...
}
```

A bad request now gets a helpful answer automatically:

```json
{
  "error": "Validation failed",
  "details": { "title": "Title is required", "pinned": "Expected boolean, received string" }
}
```

:::tip Why req.valid and not req.body?
Keeping the original `req.body` and storing cleaned values separately makes it obvious which data has been checked. (In Express 5, `req.query` is read-only, so you can't overwrite it anyway.)
:::

## Validation checklist

- **Required fields** present; **types** correct (string, number, boolean).
- **Lengths** limited: names, titles, bodies, search terms.
- **Formats** checked: email, URL, date, phone.
- **Numbers** have sensible ranges; IDs are positive integers.
- **Enums** (fixed options) only allow listed values: `z.enum(["low", "medium", "high"])`.
- **Unknown fields** ignored (Zod strips them by default).
- **Validate on the server** even if the frontend already does: anyone can call your API directly.

:::try Try it yourself
1. Add `AppError`, `notFound` and `errorHandler` to your books API from the last station.
2. Write Zod schemas for creating and updating a book (`year` must be between 1450 and the current year).
3. Send invalid JSON (`{title: }`) with curl and make sure you get a clean 400, not a crash.
4. Throw a fake bug (`undefinedFunction()`) in a route and check the client only sees "Something went wrong" while the terminal shows the stack.
:::

:::quiz
Q: A user asks for a note that doesn't exist. What kind of error is that?
- A programmer error, return 500
- *An operational error: respond 404 with a clear message
> Expected situations get 4xx responses; bugs get a generic 500.

Q: In Express 5, what happens when an await inside an async route rejects?
- The server crashes
- *Express passes the error to your error-handling middleware
> Express 4 needed asyncHandler wrappers; Express 5 doesn't.

Q: Why validate on the server if the frontend already validates?
- It's not necessary
- *Anyone can call the API directly, bypassing the frontend
> Server-side validation is the real protection.

Q: What should a 500 response contain?
- The full stack trace
- *A generic message; log the details on the server
> Internals help attackers and confuse users.
:::

:::remember
- Operational errors (bad input, not found) → clear 4xx. Bugs → generic 500 + server logs.
- Throw `AppError(message, status)` anywhere; Express 5 forwards async errors automatically.
- `notFound` after all routes, then one central `errorHandler` last.
- Validate params, query and body with Zod schemas through a reusable `validate()` middleware.
- Limit lengths, check formats, allow-list fields, and always validate on the server.
:::
