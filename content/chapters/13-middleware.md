# Middleware: The Heart of Express

:::learn
- What middleware is, and why everything in Express is built on it
- How `next()` passes a request along the chain
- Why the order of `app.use` matters so much
- Built-in, third-party and your own middleware (logging, auth, timing)
- Error-handling middleware
:::

If you understand middleware, you understand Express. Really.

## What is middleware?

**Middleware** is a function that runs **between** the request arriving and the response being sent. It receives `req`, `res` and `next`, and it can:

1. **look at or change** `req` and `res` (e.g. read a token and attach `req.user`),
2. **end the request** by sending a response (e.g. "401 not logged in"),
3. or **pass it on** to the next function by calling `next()`.

```js
function logger(req, res, next) {
  console.log(`${req.method} ${req.originalUrl}`);
  next();                     // ✅ pass the request to the next middleware/route
}

app.use(logger);              // run for every request
```

:::analogy Think of airport security
A passenger (the request) passes through stations in order: check-in (parse the body), ID check (authentication), security scan (validation), and finally the gate (your route handler). Each station can wave the passenger on (`next()`), or stop them ("you can't board": send a 401 or 400 response). The order of the stations matters: you can't check a boarding pass before it's printed.
:::

[[fig:middleware-pipeline|A request flows through middleware in the order you registered it. Any step can respond early; errors jump straight to the error handler.]]

Step through a request yourself. Turn middleware on and off and see what happens:

[[demo:middleware]]

## The three things middleware can do

```js
// 1. Change req or res, then continue
function addRequestTime(req, res, next) {
  req.requestTime = Date.now();
  next();
}

// 2. Stop the request with a response
function requireJson(req, res, next) {
  if (req.method === "POST" && !req.is("application/json")) {
    return res.status(415).json({ error: "Please send JSON" });   // no next(): it stops here
  }
  next();
}

// 3. Report an error: jump to the error handler
function checkMaintenance(req, res, next) {
  if (process.env.MAINTENANCE === "true") return next(new Error("Down for maintenance"));
  next();
}
```

:::warn The #1 middleware bug: forgetting next()
If a middleware neither sends a response nor calls `next()`, the request **hangs forever** and the client spins until it times out.
:::

## Order matters

Express runs middleware and routes **in the order you add them**.

```js
const app = express();

app.use(helmet());                 // 1. security headers for everything
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());           // 2. parse JSON BEFORE any route reads req.body
app.use(logger);                   // 3. log

app.use("/api/auth", authRoutes);  // 4. routes
app.use("/api/notes", requireAuth, noteRoutes);   //    auth only for notes

app.use(notFound);                 // 5. nothing matched → 404
app.use(errorHandler);             // 6. LAST: error handler
```

If `express.json()` came after the routes, `req.body` would be `undefined` inside them.

## Where middleware can be attached

```js
app.use(logger);                              // every request
app.use("/api/admin", requireAdmin);          // every request starting with /api/admin
app.get("/api/me", requireAuth, getMe);       // one route (list as many as you like)
router.use(requireAuth);                      // every route in this router
app.post("/api/notes", requireAuth, validate(noteSchema), createNote);   // a chain
```

## Built-in middleware

| Middleware | Does |
|---|---|
| `express.json()` | Parses JSON bodies into `req.body` |
| `express.urlencoded({ extended: true })` | Parses HTML form bodies |
| `express.static("public")` | Serves files from a folder |
| `express.text()` / `express.raw()` | Text or raw Buffer bodies (e.g. payment webhooks) |

Limit body size to protect your server: `express.json({ limit: "100kb" })`.

## Popular third-party middleware

```bash
npm install helmet cors morgan cookie-parser express-rate-limit
```

| Package | Does |
|---|---|
| `helmet` | Sets security headers |
| `cors` | Allows other origins to call your API (station 10) |
| `morgan` | Logs every request: `GET /api/notes 200 12 ms` |
| `cookie-parser` | Fills `req.cookies` |
| `express-rate-limit` | Limits how many requests a client can make (stops brute-force attacks) |

## Writing your own

### A timer

```js
function responseTime(req, res, next) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {                     // runs after the response is sent
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)} ms`);
  });
  next();
}
```

### An auth check (preview of station 25)

```js
function requireAuth(req, res, next) {
  const header = req.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Please log in" });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);   // attach the user for later steps
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
```

### Middleware with settings (a "factory")

```js
function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

app.get("/api/users", requireAuth, requireRole("admin"), listUsers);
```

## Error-handling middleware

A middleware with **four** parameters `(err, req, res, next)` is an **error handler**. Express jumps to it when:

- any middleware calls `next(err)`,
- any code **throws** inside a route,
- (Express 5) any **async route's Promise rejects**, so you don't need try/catch in every async handler.

```js
function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.statusCode || 500;
  res.status(status).json({
    error: status === 500 ? "Something went wrong" : err.message,   // don't leak internals
  });
}

app.use(errorHandler);   // register it LAST
```

Station 15 builds a complete, professional version.

:::try Try it yourself
1. Write a `logger` middleware that prints method, URL and how long the request took.
2. Write `requireApiKey` that checks `req.get("x-api-key") === process.env.API_KEY`, and apply it only to `/api/admin`.
3. Deliberately forget `next()` in the logger and watch the browser spin. Then fix it.
4. Move `app.use(express.json())` below your routes and see `req.body` become undefined.
:::

:::quiz
Q: What are a middleware's three options?
- Only call next()
- *Change req/res and call next(), send a response to stop, or call next(err)
- Only send a response
> It can pass on, stop, or report an error.

Q: Your API hangs forever on one route. Likely cause?
- The route is too slow
- *A middleware neither sent a response nor called next()
> Every middleware must do one or the other.

Q: How does Express recognise an error handler?
- Its name contains "error"
- *It has four parameters: (err, req, res, next)
> Register it after all routes.

Q: Why must express.json() come before your routes?
- It's faster
- *Routes registered earlier would run before the body is parsed, so req.body would be undefined
> Middleware runs in registration order.
:::

:::remember
- Middleware = `(req, res, next)`: change things and `next()`, respond to stop, or `next(err)`.
- Middleware runs in the order you register it: parsers first, routes, then 404, then the error handler.
- Attach it globally (`app.use`), to a path, to a router, or to single routes.
- helmet, cors, morgan, cookie-parser, express-rate-limit are the common ones.
- Error handlers have 4 parameters and go last; Express 5 forwards async errors automatically.
:::
