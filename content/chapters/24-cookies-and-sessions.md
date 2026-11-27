# Cookies and Sessions

:::learn
- Why the web "forgets" you between requests, and how cookies fix it
- Setting and reading cookies in Express, and what every cookie option does
- Sessions with `express-session`, and storing them in a database or Redis
- A complete login / logout flow using sessions
:::

## The problem: HTTP has no memory

HTTP is **stateless** (station 1): each request is a stranger. You log in with request #1, and request #2 arrives with no idea who you are. Something must travel with **every** request to say "it's me again".

## Cookies: small notes the browser carries

A **cookie** is a small piece of text the **server asks the browser to store**. The browser then sends it back **automatically** with every request to that site.

[[fig:cookie-flow|The server sets a cookie with Set-Cookie; the browser sends it back on every later request with the Cookie header.]]

```http
HTTP/1.1 200 OK
Set-Cookie: theme=dark; Path=/; Max-Age=2592000; SameSite=Lax

GET /api/settings HTTP/1.1
Cookie: theme=dark
```

:::analogy A coat-check ticket
You hand over your coat, and the attendant gives you a numbered ticket. You don't carry the coat around; you just show the ticket and they know which coat is yours. A session cookie is that ticket: the browser carries a small id, the server keeps the real information.
:::

## Cookies in Express

```bash
npm install cookie-parser
```

```js
const cookieParser = require("cookie-parser");
app.use(cookieParser(process.env.COOKIE_SECRET));   // the secret enables signed cookies

// SET
app.post("/api/theme", (req, res) => {
  res.cookie("theme", req.body.theme, {
    httpOnly: false,              // front-end JS may read this one (it's not secret)
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60 * 1000,   // 30 days, in milliseconds
  });
  res.json({ ok: true });
});

// READ
app.get("/api/theme", (req, res) => {
  res.json({ theme: req.cookies.theme || "light" });
});

// DELETE (options like path must match the ones used to set it)
app.post("/api/theme/reset", (req, res) => {
  res.clearCookie("theme");
  res.sendStatus(204);
});

// SIGNED: tamper-proof (the browser can see it, but can't change it unnoticed)
res.cookie("userId", "7", { signed: true, httpOnly: true });
req.signedCookies.userId;   // "7", or false if someone edited it
```

## Cookie options: learn these by heart

| Option | What it does | Use for login cookies |
|---|---|---|
| `httpOnly` | JavaScript in the page **can't read** the cookie | ✅ Always: stops XSS from stealing it |
| `secure` | Only sent over **HTTPS** | ✅ In production |
| `sameSite` | Whether it's sent on requests from **other** sites | `"lax"` (default good choice) or `"strict"`; `"none"` + secure only for cross-site setups |
| `maxAge` / `expires` | When it expires. Without one, it's a "session cookie" that dies when the browser closes | Your session length |
| `path` | Which paths receive it | `/` |
| `domain` | Which (sub)domains receive it | Usually leave unset |

Play with the options and see when the browser would send or block the cookie:

[[demo:cookies]]

:::key sameSite and CSRF
**CSRF** (cross-site request forgery) is when an evil site makes your browser send a request to your bank, and the browser helpfully attaches your bank cookie. `sameSite: "lax"` stops cookies being sent on cross-site POSTs, which blocks most CSRF. Station 26 covers the rest.
:::

## Sessions: the server remembers, the cookie points

Putting real data (like "role: admin") in a cookie is dangerous: the user could edit it. A **session** keeps the data **on the server**, and the cookie only holds a long random **session id**.

[[fig:session-flow|Login creates a session on the server and sends its id in a cookie. Later requests bring the id back, and the server looks the session up.]]

```bash
npm install express-session
```

```js
const session = require("express-session");

app.set("trust proxy", 1);           // when hosted behind a proxy (Render, Railway, Nginx), so "secure" works

app.use(session({
  name: "sid",                        // the cookie's name (don't reveal "connect.sid")
  secret: process.env.SESSION_SECRET, // signs the cookie; a long random string
  resave: false,                      // don't save unchanged sessions
  saveUninitialized: false,           // don't create sessions for visitors who haven't logged in
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7,  // 7 days
  },
}));
```

Now every request has `req.session`, an object you can read and write. Anything you put in it is saved for the next request from the same browser.

```js
app.get("/api/visits", (req, res) => {
  req.session.visits = (req.session.visits || 0) + 1;
  res.json({ visits: req.session.visits });
});
```

## Login and logout with sessions

```js
const bcrypt = require("bcrypt");     // station 25 explains hashing

app.post("/api/auth/login", async (req, res, next) => {
  const { email, password } = req.valid.body;
  const user = await User.findByEmail(email);
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new AppError("Wrong email or password", 401);   // same message for both: don't reveal which

  req.session.regenerate((err) => {           // new id at login: prevents "session fixation"
    if (err) return next(err);
    req.session.userId = user.id;
    req.session.role = user.role;
    res.json({ id: user.id, name: user.name, email: user.email });
  });
});

app.get("/api/auth/me", requireSession, async (req, res) => {
  const user = await User.findById(req.session.userId);
  res.json(user);
});

app.post("/api/auth/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("sid");
    res.sendStatus(204);
  });
});

function requireSession(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: "Please log in" });
  next();
}
```

## Session stores: where sessions live

By default, express-session keeps sessions **in memory**. That's fine for learning, but:

- every restart logs **everyone** out,
- memory grows forever (it even warns you: "MemoryStore is not designed for a production environment"),
- with two servers, each has different sessions.

Use a **store**:

| Store | Package |
|---|---|
| Redis (fastest, most common) | `connect-redis` + `redis` |
| PostgreSQL | `connect-pg-simple` |
| MySQL | `express-mysql-session` |

```js
// Redis example
const { RedisStore } = require("connect-redis");
const { createClient } = require("redis");

const redisClient = createClient({ url: process.env.REDIS_URL });
redisClient.connect().catch(console.error);

app.use(session({
  store: new RedisStore({ client: redisClient, prefix: "sess:" }),
  name: "sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: "lax", maxAge: 7 * 24 * 3600 * 1000 },
}));
```

## Cookies and a separate frontend

If your React app runs on `http://localhost:5173` and the API on `http://localhost:3000`, the browser treats them as **different origins**:

```js
// server
app.use(cors({ origin: "http://localhost:5173", credentials: true }));   // credentials: allow cookies
```

```js
// client
fetch("http://localhost:3000/api/auth/me", { credentials: "include" });   // send cookies
// axios: axios.get(url, { withCredentials: true })
```

`localhost:5173` and `localhost:3000` count as the **same site**, so `sameSite: "lax"` works. If the frontend and API are on totally different domains in production, you need `sameSite: "none"` and `secure: true`, or (simpler) serve both from the same domain using a proxy (`app.example.com` and `app.example.com/api`).

:::try Try it yourself
1. Build `/api/visits` with express-session and watch the count persist while the server runs, then reset after a restart.
2. Add a session store (connect-pg-simple or Redis) and see the count survive a restart.
3. Build register, login, me and logout with sessions and bcrypt.
4. Open DevTools → Application → Cookies and check that `sid` is HttpOnly. Try `document.cookie` in the console: it shouldn't appear.
:::

:::quiz
Q: What does httpOnly do?
- Sends the cookie only over HTTP
- *Prevents page JavaScript from reading the cookie
> It stops XSS attacks from stealing login cookies.

Q: In a session setup, what's stored in the cookie?
- The user's name and role
- *Only a random session id; the data stays on the server
> Like a coat-check ticket.

Q: Why is the default MemoryStore bad in production?
- It's slow
- *Sessions vanish on restart, memory grows, and multiple servers don't share sessions
> Use Redis or a database store.

Q: Your React app on another origin can't send the session cookie. What's missing?
- A new secret
- *cors({ origin, credentials: true }) on the server and credentials: "include" in fetch
> Both sides must opt in to cookies across origins.
:::

:::remember
- HTTP is stateless; cookies are sent back automatically on every request.
- Login cookies: `httpOnly`, `secure` (production), `sameSite: "lax"`, a `maxAge`.
- Sessions keep data on the server; the cookie holds only a random id. `req.session.userId = user.id`.
- Regenerate the session at login, destroy it at logout. Use a Redis or database store in production.
- Cross-origin frontends need `cors({ credentials: true })` + `credentials: "include"`.
:::
