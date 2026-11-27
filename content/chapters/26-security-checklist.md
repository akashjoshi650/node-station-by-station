# Security Checklist

:::learn
- How attackers think, and the most common ways APIs get hacked
- Headers (helmet), CORS, rate limiting and body limits
- XSS, CSRF, SQL injection and IDOR, and the fix for each
- Handling secrets and keeping dependencies safe
- A checklist to run before every launch
:::

## Think like an attacker

Assume every request might come from someone trying to break in. They don't use your nice frontend; they send whatever they want with curl or a script. Your API must be safe **on its own**.

The **OWASP Top 10** is the industry's list of the most common web security risks. Most of them come down to a few habits, all in this station.

## 1. Security headers: helmet

```js
const helmet = require("helmet");
app.use(helmet());
app.disable("x-powered-by");   // helmet already removes it; don't advertise "Express"
```

helmet sets headers that tell browsers to be stricter: block your pages being framed by other sites (clickjacking), enforce HTTPS (HSTS), stop MIME-type guessing, and set a Content-Security-Policy.

## 2. CORS: only your frontend

```js
const cors = require("cors");
const allowed = (process.env.CORS_ORIGINS || "").split(",");   // "https://app.example.com,http://localhost:5173"

app.use(cors({
  origin: (origin, cb) => (!origin || allowed.includes(origin) ? cb(null, true) : cb(new AppError("Not allowed by CORS", 403))),
  credentials: true,
}));
```

:::warn CORS is not a firewall
CORS only stops **browsers** on other sites from reading your responses. curl, Postman and scripts ignore it completely. Authentication protects your data; CORS just stops other websites from using your users' browsers against you.
:::

## 3. Rate limiting: stop brute force

```bash
npm install express-rate-limit
```

```js
const { rateLimit } = require("express-rate-limit");

app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));

// much stricter for login and register
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: { error: "Too many attempts, try again later" } }));
```

With several servers, store counts in Redis (`rate-limit-redis`) so the limit is shared.

## 4. Limit what comes in

```js
app.use(express.json({ limit: "100kb" }));      // no 50 MB JSON bodies
```

Plus Zod limits on every string length and number range (station 15), and file size limits on uploads (station 27).

## 5. SQL injection → placeholders

Covered in station 22. **Every** value in a placeholder; allow-list column names. Using Prisma or another ORM's normal methods is safe; raw "unsafe" functions are not.

## 6. XSS: Cross-Site Scripting

An attacker saves `<script>steal(document.cookie)</script>` as their note title. When another user's page displays it as HTML, the script runs **in that user's browser**.

Fixes:

- **Escape output**: React and EJS's `<%= %>` escape automatically. Never insert user content with `innerHTML`, `dangerouslySetInnerHTML` or `<%- %>` unless you've sanitized it (with `DOMPurify`).
- **httpOnly cookies**, so even a successful script can't read the session.
- **Content-Security-Policy** (helmet), which blocks inline scripts.

## 7. CSRF: Cross-Site Request Forgery

You're logged in to your bank. An evil page has a hidden form that POSTs to `bank.com/transfer`. Your browser attaches your bank cookie automatically.

Fixes:

- `sameSite: "lax"` or `"strict"` on auth cookies (blocks cross-site POSTs).
- Never change data with **GET** requests.
- For extra protection, a **CSRF token**: a random value the page must send in a header, which another site can't know. (Tokens in the `Authorization` header aren't sent automatically, so pure Bearer-token APIs aren't vulnerable to CSRF.)

## 8. Broken access control (IDOR)

The #1 risk in the OWASP Top 10. Always check that the logged-in user **owns** the thing, or has the role for the action:

```js
const note = await Note.findOne({ id, userId: req.user.id });   // not just findById(id)
```

And never trust ids or roles sent in the body: `req.body.userId` or `req.body.role = "admin"` must be ignored. The user id comes from the verified session or token.

## 9. Mass assignment

```js
await User.update(req.user.id, req.body);   // ❌ the client sends { "role": "admin" }
await User.update(req.user.id, pick(req.valid.body, ["name", "bio"]));   // ✅ allow-list
```

Zod schemas strip unknown fields, which handles this for you.

## 10. Secrets

- Keep secrets in **environment variables** (`.env` locally, the host's settings in production).
- Add `.env` to `.gitignore`. Commit a `.env.example` with **fake** values.
- Use long random values for `JWT_SECRET`, `SESSION_SECRET`, `COOKIE_SECRET`.
- If a secret is ever pushed to GitHub, **rotate it immediately** (deleting the commit isn't enough: bots scan GitHub within minutes).
- Check required env vars at startup:

```js
// src/config/env.js
const { z } = require("zod");
const env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
}).parse(process.env);    // crashes at startup with a clear message if something's missing
module.exports = env;
```

## 11. Errors that don't leak

Generic 500 messages, no stack traces in production (station 15). Same message for "wrong email" and "wrong password", so attackers can't discover which emails are registered.

## 12. Dependencies

```bash
npm audit              # list known vulnerabilities in your packages
npm audit fix          # apply safe upgrades
npm outdated           # what's behind
```

- Commit `package-lock.json`, and use `npm ci` on servers for exact versions.
- Turn on **Dependabot** (GitHub → Settings → Code security) for automatic update PRs.
- Before installing a package, check its weekly downloads, last update and GitHub repo. Typosquatted names (`expresss`) are a real attack.

## 13. HTTPS everywhere

Every host in station 30 gives you HTTPS for free. Set `secure: true` on cookies in production and `app.set("trust proxy", 1)` when behind a proxy.

## The launch checklist

:::key Before going live
- [ ] `helmet()`, `x-powered-by` off
- [ ] CORS allows only your frontend's origins
- [ ] Rate limits on the API and stricter ones on auth
- [ ] Body size limits; Zod validation on every input
- [ ] Placeholders for every SQL value
- [ ] Ownership/role checks on every protected route
- [ ] Passwords hashed with bcrypt (cost 10–12); hashes never returned
- [ ] Cookies `httpOnly`, `secure`, `sameSite`
- [ ] Secrets in env vars, validated at startup, `.env` git-ignored
- [ ] Generic errors in production, real errors logged
- [ ] `npm audit` clean, Dependabot on
- [ ] HTTPS, `trust proxy` set
:::

:::try Try it yourself
Attack your own Notes API (only your own!):
1. Send a 5 MB JSON body with curl. Does it get rejected?
2. Log in 20 times quickly with a wrong password. Do you get a 429?
3. Log in as user A and request user B's note id. 404 or leak?
4. Send `{ "role": "admin" }` to your profile update. Did it work? (It shouldn't.)
5. Save a note titled `<img src=x onerror=alert(1)>` and view it in your frontend.
6. Run `npm audit`.
:::

:::quiz
Q: Does CORS stop curl from calling your API?
- Yes
- *No, CORS is enforced only by browsers
> Authentication protects data; CORS controls which websites' scripts can read responses.

Q: What's the main fix for XSS?
- Rate limiting
- *Escape user content when displaying it (plus CSP and httpOnly cookies)
> React and EJS <%= %> escape by default.

Q: A secret was pushed to a public GitHub repo. What now?
- Delete the commit
- *Rotate (replace) the secret immediately
> Assume it was copied within minutes.

Q: The most common API vulnerability in the OWASP Top 10?
- Slow queries
- *Broken access control, like reading other users' data by changing an id
> Always check ownership and roles on the server.
:::

:::remember
- Assume every request is hostile; the API must be safe without the frontend.
- helmet, strict CORS, rate limits, body limits, Zod validation.
- Placeholders (SQL injection), escaping + CSP + httpOnly (XSS), sameSite + no GET changes (CSRF).
- Ownership and role checks everywhere; allow-list updatable fields.
- Secrets in env vars, validated at startup, rotated if leaked. `npm audit` and Dependabot.
:::
