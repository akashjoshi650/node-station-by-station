# Interview Prep

:::learn
- 76 interview questions with short, clear answers, as click-to-reveal cards
- How to answer well (and what to say when you don't know)
- A self-check list for every line of this map
- A one-page cheat sheet
:::

## How to use this station

Read the question, **say your answer out loud**, then click to compare. Speaking is the point: in an interview you have to explain, not just recognise. If you can explain it simply, you understand it.

:::tip How to answer any technical question
1. **Define it** in one sentence.
2. **Say why it exists** (the problem it solves).
3. **Give a small example**, ideally from a project you built.
4. **Mention a trade-off or a gotcha.** This is what separates juniors from strong juniors.

If you don't know: say what you **do** know and how you'd find out. "I haven't used X, but I know it's for Y, and I'd start with the docs" beats guessing.
:::

## Node.js

:::qa
Q: What is Node.js, and why is it good for APIs?
A: A JavaScript runtime built on Chrome's V8 engine and the libuv library. Its non-blocking, event-driven I/O lets one process handle thousands of connections that spend most of their time waiting on databases or networks.
Q: Node is single-threaded. How does it handle many requests at once?
A: Your JavaScript runs on one thread, but I/O (network, disk, database) is handed to the operating system or libuv's thread pool. While it waits, the event loop keeps running other callbacks; when the I/O finishes, its callback is queued and run.
Q: What is the event loop?
A: The mechanism that, whenever the call stack is empty, takes the next queued callback (timers, I/O callbacks, setImmediate…) and runs it, draining all microtasks (promise callbacks) in between.
Q: Microtasks vs macrotasks?
A: Microtasks (promise .then, code after await, queueMicrotask) run right after the current synchronous code, before any timer or I/O callback. Macrotasks (setTimeout, setInterval, I/O, setImmediate) run one per loop step.
Q: What blocks the event loop, and how do you avoid it?
A: Long synchronous work: big loops, fs.readFileSync in handlers, huge JSON.parse, sync crypto or bcrypt. Use async APIs, stream large data, and move CPU-heavy work to worker_threads or a job queue.
Q: process.nextTick vs setImmediate?
A: process.nextTick runs before other microtasks, right after the current operation; setImmediate runs in the check phase of the next loop iteration. Overusing nextTick can starve I/O.
Q: CommonJS vs ES Modules?
A: CommonJS uses require/module.exports and loads synchronously. ES Modules use import/export, are the JavaScript standard, are statically analysable and support top-level await. Enable them with "type": "module" (and use file extensions in imports).
Q: What are streams, and why use them?
A: Interfaces for processing data in chunks: readable, writable, duplex and transform. They keep memory flat for big files and responses; req and res are streams themselves. pipeline() connects them and handles errors.
Q: What is backpressure?
A: When a writable stream can't keep up with a readable one. write() returns false and you should wait for "drain"; pipe() and pipeline() handle this for you so memory doesn't explode.
Q: What is a Buffer?
A: A fixed-size chunk of raw binary data (bytes) outside the V8 heap, used for files, network data and images. Convert with buffer.toString("utf8") or Buffer.from(text).
Q: What is the EventEmitter?
A: Node's built-in publish/subscribe class: emitter.on("event", fn) to listen and emitter.emit("event", data) to trigger. Streams, HTTP servers and many core modules are EventEmitters.
Q: Why use environment variables?
A: They separate configuration and secrets from code, so the same code runs in development, test and production with different settings, and secrets never go into Git.
Q: package.json vs package-lock.json?
A: package.json lists dependencies with allowed version ranges and scripts. package-lock.json records the exact installed versions of everything, so npm ci reproduces the same tree on every machine. Commit both.
Q: dependencies vs devDependencies?
A: dependencies are needed to run the app (express, mysql2); devDependencies are only for development and tests (jest, eslint). npm ci --omit=dev skips the latter in production.
Q: What are worker_threads and the cluster module for?
A: worker_threads run CPU-heavy JavaScript in parallel threads within one process. cluster (or PM2 -i max) starts several Node processes sharing a port to use all CPU cores.
:::

## Express

:::qa
Q: What is middleware?
A: A function (req, res, next) in the request pipeline. It can read or change req/res, end the request with a response, call next() to continue, or call next(err) to jump to error handlers. Registration order is execution order.
Q: How does Express know a middleware is an error handler?
A: It has four parameters: (err, req, res, next). Express skips it in the normal flow and calls it only when an error is passed along.
Q: app.use vs app.get?
A: app.use(path, fn) matches any HTTP method and any path that starts with the prefix. app.get(path, fn) matches only GET requests for that route pattern.
Q: req.params vs req.query vs req.body?
A: Params come from route placeholders (/users/:id), query from the ?key=value string, and body from the request payload (it needs a parser like express.json()). Params and query are always strings.
Q: What is express.Router for?
A: Creating modular, mountable groups of routes (app.use("/api/users", userRouter)) with their own middleware, keeping files small and organised.
Q: How do you handle errors in async handlers?
A: Express 5 forwards rejected promises to the error handler automatically. In Express 4, wrap handlers (asyncHandler) or use try/catch with next(err). Either way, keep one central error-handling middleware.
Q: What changed in Express 5 that you should know?
A: Async errors are forwarded automatically, wildcards need names (/*splat), optional parts use braces ({:id}), req.query is read-only, req.body is undefined without a parser, and some old methods were removed.
Q: Why separate app.js from server.js?
A: So tests (supertest) can import the app without opening a network port, and startup concerns (DB check, listen, shutdown) stay apart from app configuration.
Q: What does "Cannot set headers after they are sent" mean?
A: The handler tried to send two responses for one request, usually a missing return after an early res.json() in an if.
Q: What is MVC?
A: Model (data and SQL), View (JSON or HTML templates), Controller (takes the request, calls the model, sends the response). Routes map URLs to controllers. It keeps each part small and testable.
:::

## REST and HTTP

:::qa
Q: What makes an API RESTful?
A: Resource-based URLs (nouns), standard HTTP methods for actions, stateless requests, standard status codes, and representations like JSON.
Q: PUT vs PATCH?
A: PUT replaces the whole resource, so fields you leave out are cleared or defaulted. PATCH changes only the fields you send.
Q: What does idempotent mean, and which methods are?
A: Repeating the request gives the same end state. GET, PUT, DELETE, HEAD and OPTIONS are idempotent; POST is not, because each call creates a new resource.
Q: 401 vs 403?
A: 401: "I don't know who you are" (credentials missing or invalid). 403: "I know who you are, but you're not allowed."
Q: Which status codes for create, delete, bad input, missing and duplicate?
A: 201 Created, 204 No Content, 400 Bad Request (or 422), 404 Not Found, 409 Conflict. 500 for unexpected server errors, 429 for too many requests.
Q: What is CORS?
A: A browser security rule: JavaScript from one origin can read another origin's responses only if that server sends Access-Control-Allow-Origin (and related) headers. It's configured on the server; non-browser clients ignore it.
Q: What is a preflight request?
A: An automatic OPTIONS request the browser sends before "non-simple" cross-origin requests (custom headers, JSON bodies, PUT/DELETE) to ask the server whether the real request is allowed.
Q: How do you paginate?
A: LIMIT ? OFFSET ? from validated, capped page/limit query parameters, returning metadata (total, totalPages). For huge or fast-changing tables, cursor (keyset) pagination like WHERE id < ? ORDER BY id DESC LIMIT 20 is faster and stable.
Q: How would you version an API?
A: Usually in the URL (/api/v1/...), sometimes with a header. Keep old versions working until clients migrate.
Q: What happens when you type a URL and press Enter?
A: DNS turns the name into an IP, the browser opens a TCP connection (plus TLS for HTTPS), sends an HTTP request, the server routes it and responds with status, headers and body, and the browser renders it and fetches the page's other resources.
:::

## SQL

:::qa
Q: Primary key vs foreign key?
A: A primary key uniquely identifies each row in its table. A foreign key references another table's primary key, which makes the database enforce that the relationship is valid.
Q: INNER JOIN vs LEFT JOIN?
A: INNER returns only rows with matches in both tables. LEFT returns all rows from the left table, with NULLs where there's no match; use it for "including those with none".
Q: WHERE vs HAVING?
A: WHERE filters rows before grouping. HAVING filters groups after GROUP BY, so it can use aggregates like COUNT(*).
Q: In what order does SQL run a query?
A: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. That's why a SELECT alias can't be used in WHERE but can in ORDER BY.
Q: What is an index, and what are its downsides?
A: A data structure (usually a B-tree) that speeds up lookups and sorts on its columns. Downsides: extra storage and slower INSERT/UPDATE/DELETE, because the index must be updated too.
Q: What is a transaction? What is ACID?
A: A group of statements that succeed or fail together. ACID: Atomic (all or nothing), Consistent (constraints hold), Isolated (concurrent transactions don't see each other's partial work), Durable (committed data survives crashes).
Q: What is normalization?
A: Organising tables so each fact is stored once (1NF, 2NF, 3NF), which prevents update anomalies and contradictions. You denormalize deliberately, for history (prices on order lines) or performance.
Q: How do you find the top N rows per group?
A: A window function: ROW_NUMBER() OVER (PARTITION BY group ORDER BY value DESC) in a CTE, then WHERE rn <= N.
Q: COUNT(*) vs COUNT(column)?
A: COUNT(*) counts rows; COUNT(column) counts non-NULL values in that column. After a LEFT JOIN, COUNT(right.id) correctly counts 0 for rows with no match.
Q: What is NULL, and why does = NULL never work?
A: NULL means unknown/no value; any comparison with an unknown is unknown, not true. Use IS NULL / IS NOT NULL and COALESCE for defaults.
Q: DELETE vs TRUNCATE vs DROP?
A: DELETE removes chosen rows (with WHERE) and can be rolled back; TRUNCATE quickly empties a whole table; DROP removes the table and its structure entirely.
Q: How do you prevent SQL injection?
A: Parameterised queries (placeholders), so user input is always data and never SQL. Allow-list anything that can't be a parameter, like column names or sort direction. ORMs parameterise for you.
Q: What is a connection pool, and why use one?
A: A set of reusable open database connections. Opening connections is slow, so a pool makes queries faster, limits the load on the database and handles concurrent requests safely.
Q: ORM vs raw SQL?
A: ORMs (Prisma, Sequelize, Drizzle) give productivity, types and migrations; raw SQL gives full control and performance for complex queries. Many teams use an ORM plus raw SQL where needed, and you must understand SQL either way.
Q: What is the N+1 query problem?
A: Running one query for a list and then one extra query per item (1 + N queries). Fix it with a JOIN, an IN (...) query, or the ORM's include/eager loading.
Q: MySQL vs PostgreSQL?
A: Both are solid relational databases. MySQL is everywhere and simple; PostgreSQL is stricter and richer (RETURNING, JSONB, arrays, full-text search, FULL OUTER JOIN). Most SQL is the same; placeholders differ (? vs $1).
:::

## Auth and security

:::qa
Q: Authentication vs authorization?
A: Authentication verifies identity (logging in). Authorization decides what that identity may do (roles, ownership).
Q: Why hash passwords, and why bcrypt rather than SHA-256?
A: Hashing is one-way, so a leaked database doesn't reveal passwords. bcrypt is deliberately slow and salted, making brute-force and rainbow-table attacks impractical; SHA-256 can be guessed billions of times per second.
Q: What is a salt?
A: A random value added to each password before hashing, so identical passwords get different hashes and precomputed tables are useless. bcrypt generates and stores it inside the hash.
Q: How does JWT authentication work?
A: On login, the server signs a token containing claims (user id, role, expiry) with a secret. The client sends it with each request (Authorization: Bearer or a cookie). The server verifies the signature and expiry, with no database lookup needed.
Q: Is a JWT encrypted? What should never go in it?
A: No. It's only signed, and anyone can Base64-decode the payload. Never put passwords, secrets or sensitive personal data in it.
Q: Sessions vs JWT?
A: Sessions keep state on the server (easy to revoke, need a shared store like Redis). JWTs are stateless (scale easily, hard to revoke before expiry). Short-lived access tokens plus refresh tokens combine the benefits.
Q: What are refresh tokens?
A: Long-lived tokens, stored in an httpOnly cookie and recorded in the database, used only to get new short-lived access tokens. Rotating them on each use and storing them lets you revoke logins and detect theft.
Q: Where should a browser app store tokens?
A: Preferably in an httpOnly, secure, sameSite cookie: JavaScript can't read it, so XSS can't steal it. localStorage is readable by any script on the page.
Q: What do httpOnly, secure and sameSite do?
A: httpOnly hides the cookie from JavaScript; secure sends it only over HTTPS; sameSite limits sending it on cross-site requests, which protects against CSRF.
Q: What is CSRF, and how do you prevent it?
A: Another site makes the user's browser send an authenticated request that carries their cookies automatically. Prevent it with sameSite cookies, CSRF tokens, and requiring custom headers (like Authorization) for changes.
Q: What is XSS?
A: An attacker's script is injected into pages other users see. Prevent it by escaping output, a Content-Security-Policy (helmet), validating input, and keeping auth cookies httpOnly.
Q: What is IDOR?
A: Insecure Direct Object Reference: accessing someone else's data by changing an id in the URL. Prevent it by scoping every query to the owner (WHERE id = ? AND user_id = ?) or checking ownership first.
Q: How do you secure an Express API before launch?
A: helmet, strict CORS, rate limiting, body size limits, Zod validation, placeholders, ownership and role checks, bcrypt, secure cookies, secrets in env vars, generic production errors, npm audit, HTTPS.
Q: What does rate limiting protect against?
A: Brute-force login attempts, scraping and simple denial-of-service. Stricter limits on auth routes; a shared store (Redis) when running several servers.
:::

## Testing, deployment and the real world

:::qa
Q: Unit vs integration vs end-to-end tests?
A: Unit tests check one function alone; integration tests check several parts together (an endpoint through HTTP with a test DB); end-to-end tests drive the whole app through a browser. For APIs, integration tests with supertest give the best value.
Q: How do you test an Express endpoint?
A: Export the app, then with supertest: await request(app).post("/api/notes").set("Authorization", ...).send(body), and assert on res.status and res.body. Use a separate test database and reset it between tests.
Q: What is mocking?
A: Replacing a real dependency (email, payments, a slow API) with a fake you control and can inspect, so tests are fast, free and don't touch the outside world.
Q: How do you handle file uploads?
A: multer for multipart/form-data, with size limits, a type allow-list and random filenames; store the files in object storage (S3, R2, Cloudinary), not the server's temporary disk.
Q: What is graceful shutdown?
A: On SIGTERM/SIGINT: stop accepting new connections (server.close()), let current requests finish, close the database pool, then exit, with a timeout as a fallback.
Q: What does Docker give you?
A: The app and its exact runtime packaged as an image that runs the same everywhere. Docker Compose runs the app with its database and other services using one command.
Q: What is PM2?
A: A process manager for Node: keeps the app running, restarts it after crashes or reboots, runs it in cluster mode across CPU cores, and manages logs and zero-downtime reloads.
Q: Why do you need app.set("trust proxy") in production?
A: Behind a host's proxy or Nginx, Express otherwise thinks requests are plain HTTP from the proxy's IP, which breaks secure cookies, req.ip and rate limiting.
Q: How would you make a slow endpoint faster?
A: Measure first (timings, EXPLAIN). Then: add the right index, select fewer columns, paginate, fix N+1 queries, cache hot results (Redis), and move heavy work to a background job.
Q: What is caching, and what's hard about it?
A: Storing results (in memory or Redis) so repeated requests skip the slow work. The hard part is invalidation: knowing when cached data is stale. Use short expiry times and clear the cache on writes.
Q: Logging best practices?
A: Structured JSON logs (pino) with levels, a request id on every line, errors logged with stack traces, and secrets (passwords, tokens, cookies) always redacted.
:::

## "Tell me about a project": your answer

Use the capstone. A strong 60-second answer:

> "I built a Notes REST API with Express 5 and MySQL. It has JWT authentication in httpOnly cookies with bcrypt-hashed passwords, role-based access for admins, and every note query is scoped to its owner to prevent IDOR. Inputs are validated with Zod, there's one central error handler that maps database errors like duplicates to proper status codes, and I used an MVC structure with the app separate from the server so I could test it with supertest. It's deployed on [host] with a managed database. If I did it again, I'd add refresh tokens and caching for the list endpoint."

Then be ready for "why bcrypt?", "why httpOnly?", "what's IDOR?" and "how would you scale it?": they're all in the cards above.

## Self-check: am I confident yet?

Tick a box only if you can do it **without looking anything up**. Any unticked box tells you exactly which station to revisit.

**Node.js**

- [ ] Explain the event loop and predict the order of `console.log`, `setTimeout` and promise callbacks
- [ ] Explain why a `while` loop in a route handler freezes every user
- [ ] Set up a project with `npm init`, ES Modules and `npm run dev`
- [ ] Read and write files with `fs/promises` and build paths with `path.join`
- [ ] Convert callback code to async/await and handle errors with try/catch
- [ ] Load config from `.env` and explain why secrets don't go in Git

**Express**

- [ ] Create routes for all five methods and read params, query and body
- [ ] Write custom middleware, and explain `next()`, `next(err)` and why order matters
- [ ] Split routes into Router files mounted under prefixes
- [ ] Write a 404 handler and a central error handler; throw custom errors with status codes
- [ ] Validate input and return useful 400 errors
- [ ] Explain the difference between `app.js` and `server.js`

**REST and MVC**

- [ ] Design URLs and methods for a new resource (e.g. `/api/projects/:id/tasks`)
- [ ] Choose the right status code for create, delete, invalid input, not logged in, forbidden, not found and duplicate
- [ ] Implement pagination, filtering and sorting safely
- [ ] Explain what belongs in a model, a controller and a route, and why

**SQL**

- [ ] Design tables with primary keys, foreign keys, NOT NULL, UNIQUE and the right types
- [ ] Write CRUD queries, and never forget WHERE on UPDATE/DELETE
- [ ] Write INNER and LEFT joins, including "those with none" queries
- [ ] Use GROUP BY with HAVING, and explain the order SQL runs in
- [ ] Model one-to-many and many-to-many relationships
- [ ] Use a transaction for multi-step changes
- [ ] Write a window-function query, such as each user's latest post

**Node + SQL**

- [ ] Create a connection pool and explain why it beats one connection per request
- [ ] Use placeholders everywhere and explain SQL injection with an example
- [ ] Read `insertId` and `affectedRows`, and turn them into the right HTTP response
- [ ] Run a transaction on a dedicated connection: commit, rollback and release

**Cookies, sessions and auth**

- [ ] Set, read and clear cookies, and explain `httpOnly`, `secure` and `sameSite`
- [ ] Implement session login and logout with express-session
- [ ] Hash and compare passwords with bcrypt
- [ ] Implement JWT register, login and a `requireAuth` middleware from scratch
- [ ] Implement role checks (`requireRole`) and ownership checks (no IDOR)
- [ ] Explain sessions vs JWT and when to use each

**Real world**

- [ ] Build the capstone Notes API from memory (peeking at small details is fine)
- [ ] Fix the top 10 errors in the debugging station without searching
- [ ] Configure CORS for a separate frontend, with cookies working
- [ ] Write supertest tests, including error cases
- [ ] Deploy an API with environment variables and a hosted database

:::key When everything is ticked
You have a solid, job-ready foundation in Node, Express and SQL. Good next steps: **TypeScript**, Prisma or Drizzle in a real project, **Redis** caching, **Docker** in daily use, and a frontend framework (React!) talking to your API.
:::

## Cheat sheet

### Express

| Task | Code |
|---|---|
| Create app | `const app = express()` |
| Parse JSON | `app.use(express.json())` |
| Route | `app.get("/path/:id", handler)` |
| Router | `const r = Router(); app.use("/api/x", r)` |
| Params / query / body | `req.params`, `req.query`, `req.body` |
| JSON with status | `res.status(201).json(obj)` |
| Middleware | `(req, res, next) => { ...; next(); }` |
| Error handler | `(err, req, res, next) => { ... }` |
| Static files | `app.use(express.static("public"))` |
| Templates | `app.set("view engine", "ejs"); res.render("view", data)` |
| Cookies | `res.cookie(name, val, opts)`, `req.cookies`, `res.clearCookie(name)` |
| Session | `req.session.userId = 1`, `req.session.destroy()` |

### SQL

| Task | SQL |
|---|---|
| Create | `INSERT INTO t (a, b) VALUES (?, ?)` |
| Read | `SELECT a, b FROM t WHERE x = ? ORDER BY a LIMIT 10` |
| Update | `UPDATE t SET a = ? WHERE id = ?` |
| Delete | `DELETE FROM t WHERE id = ?` |
| Join | `SELECT … FROM a JOIN b ON b.a_id = a.id` |
| Group | `SELECT x, COUNT(*) FROM t GROUP BY x HAVING COUNT(*) > 1` |
| Top N per group | `ROW_NUMBER() OVER (PARTITION BY g ORDER BY v DESC)` |
| Transaction | `BEGIN; … COMMIT;` / `ROLLBACK;` |

### Auth

| Task | Code |
|---|---|
| Hash a password | `await bcrypt.hash(pw, 12)` |
| Check a password | `await bcrypt.compare(pw, hash)` |
| Sign a JWT | `jwt.sign({ sub, role }, SECRET, { expiresIn: "15m" })` |
| Verify a JWT | `jwt.verify(token, SECRET)` |
| Protect a route | `router.get("/x", requireAuth, handler)` |
| Role check | `requireRole("admin")` → 403 if not allowed |

### Packages worth knowing

| Package | Purpose |
|---|---|
| `express` | Web framework |
| `mysql2` / `pg` / `better-sqlite3` | SQL drivers |
| `prisma` / `drizzle-orm` / `sequelize` / `knex` | ORMs and query builders |
| `zod` | Validation |
| `bcrypt` / `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT |
| `cookie-parser` / `express-session` | Cookies and sessions |
| `helmet` / `cors` / `express-rate-limit` | Security |
| `multer` | File uploads |
| `morgan` / `pino` | Logging |
| `jest` or `vitest` + `supertest` | Testing |
| `ejs` | HTML templates |

:::remember
- Say answers out loud: define → why → example → trade-off.
- The capstone is your "tell me about a project" answer.
- Unticked self-check boxes are your study plan.
- You came here from zero. Look how far the line goes now.
:::
