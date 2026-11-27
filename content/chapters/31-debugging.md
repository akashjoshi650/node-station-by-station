# Debugging: Errors and How to Fix Them

:::learn
- A calm, repeatable way to find any bug
- How to read a stack trace
- Debugging with the VS Code debugger instead of console.log everywhere
- A dictionary of the errors you'll actually see, with their fixes
- The 15 mistakes almost every beginner makes
:::

## The debugging method

1. **Read the whole error message.** Really read it. 80% of the time it tells you exactly what's wrong.
2. **Find the first line of the stack trace that's in *your* code.**
3. **Reproduce it**: find the smallest request or input that causes it.
4. **Check your assumptions**: log or inspect the values right before the failing line. What is `req.body`, really?
5. **Change one thing at a time**, then test again.
6. **Search the exact error text** (in quotes) if you're stuck, then read the answer, don't just paste it.

:::analogy A doctor, not a guesser
A good doctor doesn't prescribe random medicine. They ask where it hurts, run a test, and narrow it down. Changing code randomly until it works means you'll never know why it broke, and it'll break again.
:::

## Reading a stack trace

```text
TypeError: Cannot read properties of undefined (reading 'title')
    at createNote (/app/src/controllers/noteController.js:18:29)      ← your code: start here
    at Layer.handle (/app/node_modules/router/lib/layer.js:152:17)    ← Express internals: skip
    at next (/app/node_modules/router/lib/route.js:157:13)
```

- **Line 1**: the error **type** and **message**: something was `undefined`, and we tried to read `.title` from it.
- **The first line in your files**: `noteController.js`, line **18**, column 29.
- Ignore the `node_modules` lines unless your code isn't in the trace at all.

Here, `req.body` was `undefined`, so `req.body.title` crashed. Why? `express.json()` is missing, or the request didn't send `Content-Type: application/json`.

## Better than console.log: the debugger

`console.log` works, but the debugger lets you **pause** your app on any line and look at every variable.

1. In VS Code, click left of a line number to set a **breakpoint** (a red dot).
2. Open the Run and Debug panel → **JavaScript Debug Terminal**.
3. Run `npm run dev` in that terminal.
4. Send a request. The app **pauses** on your line. Hover over variables, look at the Variables panel, step line by line (F10), step into functions (F11).

Or start Node with the inspector and open `chrome://inspect` in Chrome:

```bash
node --inspect src/server.js
```

Add `debugger;` in your code to pause there whenever the debugger is attached.

### Smarter logging

```js
console.log({ body: req.body, params: req.params });   // label your values
console.table(rows);                                   // arrays of objects as a table
console.dir(obj, { depth: null });                     // see deeply nested objects
console.time("query"); /* ... */ console.timeEnd("query");   // how long it took
```

Log SQL in development: Prisma's `log: ["query"]`, or print the SQL string and params before running them.

## The error dictionary

### Starting the server

| Error | Means | Fix |
|---|---|---|
| `Error: Cannot find module 'express'` | Package not installed | `npm install` (are you in the right folder?) |
| `Cannot find module './routes/notes'` | Wrong path, or (ES Modules) missing `.js` | Check the path and spelling; ESM imports need `./notes.js` |
| `SyntaxError: Cannot use import statement outside a module` | Using `import` in CommonJS | Add `"type": "module"` to package.json, or use `require` |
| `ReferenceError: require is not defined in ES module scope` | Using `require` in an ES Module | Use `import`, or remove `"type": "module"` |
| `Error: listen EADDRINUSE: address already in use :::3000` | Something already uses port 3000 (often your old server) | Stop the other process, or use another `PORT`. Find it: `npx kill-port 3000` |
| `node: .env: not found` | `--env-file=.env` but no .env file | Copy `.env.example` to `.env` |
| `ReferenceError: __dirname is not defined` | ES Modules don't have it | `import.meta.dirname` (Node 20.11+) |

### Database

| Error | Means | Fix |
|---|---|---|
| `ECONNREFUSED 127.0.0.1:3306` (or `:5432`) | Database isn't running or wrong host/port | Start MySQL/Postgres; check `DB_HOST`, `DB_PORT` |
| `ER_ACCESS_DENIED_ERROR` / `password authentication failed` | Wrong username or password | Check `.env` values |
| `ER_BAD_DB_ERROR: Unknown database` / `database "x" does not exist` | Database not created | Run `schema.sql` / `CREATE DATABASE` |
| `ER_NO_SUCH_TABLE` / `relation "notes" does not exist` | Table missing | Run the schema or migrations |
| `ER_DUP_ENTRY` / code `23505` | Duplicate value in a UNIQUE column | Return 409 (expected, not a bug) |
| `ER_PARSE_ERROR` / `syntax error at or near` | Broken SQL | Print the SQL; look just before the position it mentions |
| `ER_NO_REFERENCED_ROW_2` / `23503` | Foreign key points to a row that doesn't exist | Check the id exists first; return 400/404 |
| `Incorrect arguments to mysqld_stmt_execute` | `pool.execute` with LIMIT values as strings | Convert to numbers, or use `pool.query` |
| Queries hang forever | Pool exhausted: connections not released | `release()` in `finally` |

### Requests and responses

| Error | Means | Fix |
|---|---|---|
| `req.body` is `undefined` | No body parser, or wrong Content-Type | `app.use(express.json())` before routes; send `Content-Type: application/json` |
| `ERR_HTTP_HEADERS_SENT: Cannot set headers after they are sent` | Two responses for one request | `return res.status(...).json(...)` in early exits |
| Request hangs, no response | A middleware didn't call `next()` or respond | Every path must do one or the other |
| `404` for a route that exists | Wrong method, path typo, router mounted at a different prefix, or route registered after the 404 handler | Check `app.use("/api/notes", router)` + `router.get("/")` = `/api/notes` |
| `SyntaxError: Unexpected token … in JSON` | The client sent invalid JSON | Your error handler should return 400 |
| CORS error in the browser console | Server didn't allow that origin | `cors({ origin: "http://localhost:5173", credentials: true })` |
| Cookie not being sent | Cross-origin without credentials, or `secure` on plain http | `credentials: "include"`, check `sameSite`/`secure` |
| `PathError: Missing parameter name` (Express 5) | Old Express 4 path like `*` or `/:id?` | `/*splat`, `/{:id}` |

### Auth

| Error | Means | Fix |
|---|---|---|
| `JsonWebTokenError: invalid signature` | Token signed with a different secret | Same `JWT_SECRET` everywhere; log in again |
| `TokenExpiredError: jwt expired` | Token is too old | Log in again / refresh token |
| `secretOrPrivateKey must have a value` | `JWT_SECRET` missing | Check `.env` is loaded |
| `bcrypt.compare` always false | Comparing with the wrong column, or the password was stored unhashed | Compare against `password_hash`; re-register |

### JavaScript itself

| Error | Usually |
|---|---|
| `TypeError: Cannot read properties of undefined (reading 'x')` | The thing before `.x` is undefined: a missing `await`, a typo, or no matching row (`rows[0]`) |
| `TypeError: x is not a function` | Wrong import (default vs named), or a typo |
| `ReferenceError: x is not defined` | Misspelled, or not imported/declared |
| `[object Promise]` printed or saved | Missing `await` |
| `UnhandledPromiseRejection` | An async error nobody caught |

## The 15 classic beginner mistakes

1. **Forgetting `await`**: you get a Promise instead of rows.
2. **`express.json()` after the routes**, or not at all.
3. **Two responses** in one handler (missing `return`).
4. **Gluing user input into SQL** instead of using placeholders.
5. **Comparing `req.params.id` (a string) with `===` to a number.**
6. **Forgetting `next()`** in middleware.
7. **Error handler with 3 parameters** instead of 4, or registered before the routes.
8. **Storing plain passwords**, or returning `password_hash` in responses.
9. **No ownership check**: `WHERE id = ?` without `AND user_id = ?`.
10. **Committing `.env`** to GitHub.
11. **Not releasing pooled connections** in transactions.
12. **`UPDATE`/`DELETE` without `WHERE`.**
13. **`SELECT *` everywhere**, leaking columns you didn't mean to send.
14. **Trusting the frontend's validation** and skipping server validation.
15. **Ignoring the error message** and changing random things.

:::tip Rubber-duck debugging
Explain the bug out loud, line by line, to a rubber duck (or a patient friend). Half the time you find it mid-sentence, because explaining forces you to check every assumption.
:::

:::try Try it yourself
Break your capstone on purpose, one at a time, and read the error before fixing it:
1. Remove `app.use(express.json())`.
2. Remove one `await` in a model.
3. Stop your MySQL server and start the app.
4. Put a wrong `JWT_SECRET` in `.env`, restart, and use an old token.
5. Set a breakpoint in `createNote` and inspect `req.valid.body` in the debugger.
:::

:::quiz
Q: Where should you start reading a stack trace?
- The last line
- *The first line that points to your own files
> node_modules lines are usually just Express calling your code.

Q: You see EADDRINUSE :::3000. What's wrong?
- The database is down
- *Another process (often your old server) is already using port 3000
> Stop it or pick another port.

Q: Your log shows [object Promise] instead of data. Likely cause?
- A database error
- *A missing await
> Async functions return Promises; await unwraps them.

Q: Queries start hanging after a while. Common cause?
- Too much data
- *Connections taken from the pool are never released
> Release in a finally block.
:::

:::remember
- Read the full error, find the first stack line in your code, reproduce, inspect values, change one thing.
- Use the VS Code JavaScript Debug Terminal and breakpoints; label your logs.
- Most errors are: missing package/path, database not running or wrong credentials, missing body parser, double responses, missing await, missing next().
- Keep this station open while you build: it's a lookup table.
:::
