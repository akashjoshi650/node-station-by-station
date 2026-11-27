# Authentication: bcrypt and JWT

:::learn
- Authentication vs authorization (who you are vs what you may do)
- Storing passwords safely with bcrypt hashing
- JSON Web Tokens (JWT): what's inside one, and how signing works
- A full register / login / protected-route flow with JWT
- Roles, refresh tokens, and choosing between sessions and JWT
:::

## Two words that sound alike

| | Authentication | Authorization |
|---|---|---|
| Question | **Who are you?** | **What are you allowed to do?** |
| Example | Logging in with email + password | Only admins can delete users; you can only edit **your** notes |
| Failure status | **401** Unauthorized (really "unauthenticated") | **403** Forbidden |

## Passwords: never store them

If your database leaks (it happens to big companies every year), plain passwords let attackers into your users' **other** accounts too, because people reuse passwords.

So we store a **hash**: the result of a one-way function. You can turn a password into a hash, but not a hash back into a password. At login, you hash what the user typed and **compare**.

:::analogy A fingerprint
You can take a fingerprint from a person, but you can't rebuild the person from the fingerprint. To check someone, you take a new fingerprint and compare.
:::

### Why bcrypt, and not SHA-256?

General hashes like SHA-256 are **designed to be fast**: a gaming GPU can try billions per second, so short passwords fall quickly. **bcrypt** (also argon2 and scrypt) is designed to be **slow on purpose**, and adds a random **salt** to every password so identical passwords get different hashes.

Try it: hash a password, hash it again, and compare:

[[demo:hash]]

```bash
npm install bcrypt         # or bcryptjs (pure JavaScript, no compiling, a bit slower)
```

```js
const bcrypt = require("bcrypt");

// at REGISTER
const passwordHash = await bcrypt.hash(password, 12);   // 12 = cost: each +1 doubles the time
// "$2b$12$Kq3N6...": the algorithm, cost and salt are stored inside the hash itself

// at LOGIN
const ok = await bcrypt.compare(passwordTyped, user.password_hash);   // true / false
```

:::warn bcrypt only uses the first 72 bytes
Very long passwords are cut at 72 bytes. Set a max length (e.g. 72 characters) in your Zod schema, and a minimum (8+).
:::

## JWT: a signed ID card

With sessions (station 24), the server stores who's logged in. A **JSON Web Token** takes the opposite approach: the server gives the client a **signed** token containing who they are, and doesn't store anything. On each request, the server just checks the signature.

:::analogy A festival wristband
At the entrance they check your ticket once and put a wristband on you, stamped with a special mark that's hard to fake. After that, any guard just looks at the wristband. They don't phone the ticket office each time. But if the wristband is stolen, it works until it expires, which is why it expires quickly.
:::

### What's inside a JWT

A JWT is three Base64URL parts joined by dots:

```text
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI3Iiwicm9sZSI6InVzZXIiLCJpYXQiOjE3NjQwMDAwMDAsImV4cCI6MTc2NDAwMDkwMH0.Xb4R...
        header                                   payload                                                           signature
```

[[fig:jwt-structure|Header (algorithm) + payload (claims) are just encoded, not encrypted. The signature proves nobody changed them.]]

| Part | Contains |
|---|---|
| **Header** | `{ "alg": "HS256", "typ": "JWT" }` |
| **Payload** | "Claims": `sub` (user id), `role`, `iat` (issued at), `exp` (expires) |
| **Signature** | `HMAC-SHA256(header + "." + payload, SECRET)` |

:::key The payload is readable by anyone
Base64 is **encoding**, not encryption. Paste any JWT into the demo below and you'll read it. **Never put passwords or private data in a JWT.** The signature doesn't hide the data; it proves the data wasn't **changed**.
:::

Create a token, decode it, then try tampering with it:

[[demo:jwt]]

### Signing and verifying in Node

```bash
npm install jsonwebtoken
```

```js
const jwt = require("jsonwebtoken");

// SIGN (at login)
const token = jwt.sign(
  { sub: String(user.id), role: user.role },     // payload: keep it small
  process.env.JWT_SECRET,                         // a long random secret (32+ bytes)
  { expiresIn: "15m" }                            // short-lived!
);

// VERIFY (on every protected request)
try {
  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  // { sub: "7", role: "user", iat: ..., exp: ... }
} catch (err) {
  // TokenExpiredError, JsonWebTokenError → 401
}
```

Make a strong secret once: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

## The full flow

[[fig:jwt-flow|Register stores a hash. Login checks it and returns a token. Every later request sends the token; middleware verifies it and attaches req.user.]]

### Register

```js
// controllers/auth.controller.js
exports.register = async (req, res) => {
  const { name, email, password } = req.valid.body;
  const existing = await User.findByEmail(email);
  if (existing) throw new AppError("Email already registered", 409);

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email: email.toLowerCase(), passwordHash });
  res.status(201).json({ id: user.id, name: user.name, email: user.email });   // never return the hash
};
```

### Login

```js
exports.login = async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await User.findByEmail(email.toLowerCase());
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new AppError("Wrong email or password", 401);

  const token = jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, { expiresIn: "15m" });

  // Option A: send it in the body; the client stores it and sends "Authorization: Bearer <token>"
  // Option B (safer in browsers): put it in an httpOnly cookie
  res.cookie("token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 15 * 60 * 1000 });
  res.json({ user: { id: user.id, name: user.name, role: user.role }, token });
};
```

### Protect routes

```js
// middleware/requireAuth.js
const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");

module.exports = (req, res, next) => {
  const header = req.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : req.cookies?.token;
  if (!token) return next(new AppError("Please log in", 401));

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    next(new AppError("Invalid or expired token", 401));
  }
};
```

```js
// middleware/requireRole.js
module.exports = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : next(new AppError("You don't have permission", 403));
```

```js
router.get("/api/auth/me", requireAuth, me);
router.use("/api/notes", requireAuth, noteRoutes);
router.get("/api/users", requireAuth, requireRole("admin"), listUsers);
```

### Ownership: the authorization people forget

Being logged in isn't enough. User 7 must not read user 8's note just by changing the URL to `/api/notes/99`:

```sql
SELECT * FROM notes WHERE id = ? AND user_id = ?      -- always include the owner
```

This bug has a name, **IDOR** (Insecure Direct Object Reference), and it's one of the most common real-world API vulnerabilities.

## Where should the browser keep the token?

| Storage | Risk |
|---|---|
| `localStorage` | Any XSS script can read and steal it |
| **httpOnly cookie** | JavaScript can't read it; add `sameSite` against CSRF |
| Memory (a JS variable) | Lost on refresh; often combined with a refresh cookie |

For browser apps, an **httpOnly cookie** is the safer default. For mobile apps and server-to-server calls, the `Authorization: Bearer` header is normal.

## Refresh tokens: short access, long login

Short access tokens (15 min) limit damage if stolen, but users don't want to log in every 15 minutes. So login gives **two** tokens:

| Token | Lives | Used for | Stored |
|---|---|---|---|
| **Access token** | ~15 minutes | Every API request | Memory or httpOnly cookie |
| **Refresh token** | ~7–30 days | Only `POST /api/auth/refresh` to get a new access token | httpOnly cookie, **and** recorded in the database |

```js
exports.refresh = async (req, res) => {
  const token = req.cookies.refresh;
  if (!token) throw new AppError("Please log in", 401);
  const payload = jwt.verify(token, process.env.REFRESH_SECRET);
  const stored = await RefreshToken.find(payload.jti);              // was it revoked?
  if (!stored || stored.revoked) throw new AppError("Please log in", 401);

  await RefreshToken.revoke(payload.jti);                           // rotation: each refresh token works once
  const { access, refresh } = await issueTokens(payload.sub);       // new pair
  res.cookie("refresh", refresh, { httpOnly: true, secure: true, sameSite: "strict", path: "/api/auth/refresh" });
  res.json({ access });
};
```

Storing refresh tokens lets you **log users out** (revoke) and detect stolen tokens being reused.

## Sessions or JWT?

| | Sessions | JWT |
|---|---|---|
| Server stores | Session data (Redis/DB) | Nothing (unless refresh tokens) |
| Logout / ban immediately | Easy: delete the session | Hard: the token is valid until it expires |
| Multiple servers | Need a shared store | Any server with the secret can verify |
| Best for | Classic websites, one backend | Mobile apps, many services, third-party APIs |

:::tip The honest answer
For a normal web app with one backend, **sessions with an httpOnly cookie** are simpler and easier to secure. Use JWT when you need stateless tokens across services or for mobile clients. Interviewers love hearing you know the trade-off.
:::

:::try Try it yourself
1. Build register and login with bcrypt (cost 12) and Zod validation (email format, password 8–72 characters).
2. Return a 15-minute JWT and protect `GET /api/auth/me` with `requireAuth`.
3. Add a `role` column and an admin-only `GET /api/users`.
4. Make the notes routes ownership-safe: log in as two users and try to read each other's notes by id.
5. Bonus: add refresh tokens with rotation, stored in a `refresh_tokens` table.
:::

:::quiz
Q: Which status for "logged in, but not allowed"?
- 401
- *403
- 404
> 401 = not authenticated; 403 = authenticated but not authorized.

Q: Why bcrypt instead of SHA-256 for passwords?
- SHA-256 can be reversed
- *bcrypt is slow on purpose and salted, which makes guessing attacks expensive
> Fast hashes let attackers try billions of guesses per second.

Q: Can anyone read a JWT's payload?
- No, it's encrypted
- *Yes: it's only Base64-encoded; the signature only proves it wasn't changed
> Never put secrets in a JWT.

Q: User 7 requests /api/notes/99, which belongs to user 8. What prevents it?
- The JWT
- *Checking ownership: WHERE id = ? AND user_id = ?
> Authentication isn't authorization; this bug is called IDOR.
:::

:::remember
- Authentication = who you are (401). Authorization = what you may do (403).
- Store `bcrypt.hash(password, 12)`; check with `bcrypt.compare`. Never store or return plain passwords or hashes.
- A JWT = header.payload.signature; the payload is readable, the signature proves it's unchanged.
- `jwt.sign(payload, secret, { expiresIn: "15m" })`, `jwt.verify(...)` in `requireAuth`, attach `req.user`.
- Always check ownership. Prefer httpOnly cookies in browsers; use refresh tokens for long logins.
- Sessions: simple and revocable. JWT: stateless and cross-service. Know the trade-off.
:::
