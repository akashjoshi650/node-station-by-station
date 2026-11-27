# Uploads, Logging and Graceful Shutdown

:::learn
- Accepting file uploads safely with multer
- Where to store files in production (cloud storage, not your server)
- Logging like a professional: morgan for requests, pino for everything else
- Shutting down cleanly so no request is cut off halfway
:::

## File uploads with multer

Browsers send files as **multipart/form-data**, a format `express.json()` doesn't understand. **multer** reads it.

```bash
npm install multer
```

```js
const multer = require("multer");
const path = require("node:path");
const crypto = require("node:crypto");

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, crypto.randomUUID() + ext);          // never trust the original name
  },
});

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },      // 2 MB, one file
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(new AppError("Only JPEG, PNG or WebP images", 400));
  },
});

// "avatar" is the form field's name
app.post("/api/me/avatar", requireAuth, upload.single("avatar"), async (req, res) => {
  if (!req.file) throw new AppError("Please choose a file", 400);
  // req.file = { filename, path, size, mimetype, originalname, ... }
  await User.update(req.user.id, { avatar: req.file.filename });
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

app.use("/uploads", express.static("uploads"));
```

Other shapes: `upload.array("photos", 5)` → `req.files`; `upload.fields([{ name: "cover", maxCount: 1 }, { name: "gallery", maxCount: 8 }])`.

The browser side:

```js
const form = new FormData();
form.append("avatar", fileInput.files[0]);
await fetch("/api/me/avatar", { method: "POST", body: form, credentials: "include" });
// don't set Content-Type yourself: the browser adds the multipart boundary
```

### Upload safety

- **Limit size** and number of files.
- **Allow-list types**. The `mimetype` comes from the client, so for important cases check the file's real content (the `file-type` package reads its first bytes).
- **Rename files** with random names. Never use `originalname` as a path (`../../server.js` is a valid "name").
- **Don't serve uploads as HTML or JavaScript**, or an uploaded `.html` becomes stored XSS.
- Handle multer errors (`LIMIT_FILE_SIZE` → 413) in your error handler.

### Where files live in production

Servers on Render, Railway and most clouds have **temporary disks**: files vanish at the next deploy or restart, and with two servers, each has different files. Store uploads in **object storage**: Amazon S3, Cloudflare R2, Cloudinary (images), Supabase Storage.

```js
// a common pattern: upload to memory, then send to S3
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5_000_000 } });
// then: await s3.send(new PutObjectCommand({ Bucket, Key, Body: req.file.buffer, ContentType: req.file.mimetype }));
```

:::tip Pre-signed URLs
For large files, let the browser upload **directly** to S3/R2 with a short-lived "pre-signed URL" your API creates. The file never passes through your server.
:::

## Logging

`console.log` is fine while learning. In production you want logs that are **structured** (JSON, so tools can search them), **levelled** (info, warn, error), and that **never contain secrets**.

### Request logs with morgan

```js
const morgan = require("morgan");
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
// dev:  GET /api/notes 200 12.345 ms - 512
```

### App logs with pino

```bash
npm install pino pino-http
npm install pino-pretty --save-dev
```

```js
// src/config/logger.js
const pino = require("pino");
module.exports = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: ["req.headers.authorization", "req.headers.cookie", "password", "*.password"],   // hide secrets
  ...(process.env.NODE_ENV !== "production" && { transport: { target: "pino-pretty" } }),
});
```

```js
const logger = require("./config/logger");
app.use(require("pino-http")({ logger }));     // logs every request, gives you req.log

logger.info({ userId: 7 }, "User logged in");
logger.warn({ ip: req.ip }, "Too many login attempts");
logger.error({ err }, "Payment failed");
```

| Level | For |
|---|---|
| `fatal` / `error` | Something broke; someone should look |
| `warn` | Odd but handled (failed logins, slow queries) |
| `info` | Normal milestones (server started, user registered) |
| `debug` | Details only while debugging |

:::warn Never log
Passwords, tokens, full cookies, card numbers, or whole request bodies on auth routes. Logs are often stored for months and read by many people.
:::

Give each request an id (pino-http does) and include it in error responses, so a user's "error ID 3f9a…" leads you straight to the log line.

## Crashes you didn't catch

```js
process.on("unhandledRejection", (reason) => {
  logger.fatal({ reason }, "Unhandled promise rejection");
  shutdown(1);
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  shutdown(1);                    // the app may be in a broken state: restart it
});
```

A **process manager** (PM2, Docker's restart policy, or your host) restarts the app after it exits.

## Graceful shutdown

When you deploy, the host sends your app a **SIGTERM** signal ("please stop"). If the app just dies, requests in progress get cut off and database connections are left hanging.

A **graceful shutdown**: stop accepting new requests, let current ones finish, close the database, then exit.

```js
// src/server.js
const app = require("./app");
const pool = require("./config/db");
const logger = require("./config/logger");

const server = app.listen(PORT, () => logger.info(`API on ${PORT}`));

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("Shutting down...");

  const force = setTimeout(() => process.exit(1), 10_000).unref();   // give up after 10 s

  server.close(async () => {          // stops new connections, waits for open requests
    try {
      await pool.end();               // close database connections (Prisma: prisma.$disconnect())
      logger.info("Closed cleanly");
      process.exit(code);
    } catch (err) {
      logger.error({ err }, "Error while closing");
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => shutdown(0));   // from your host / Docker / PM2
process.on("SIGINT", () => shutdown(0));    // Ctrl+C
```

:::analogy Closing a shop
You don't push customers out at 9 pm sharp. You lock the door for new people, serve the ones still inside, cash up the register (close the database), and then switch off the lights.
:::

## Health checks

Hosts and load balancers ping a URL to see if your app is alive:

```js
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: "db_unavailable" });
  }
});
```

:::try Try it yourself
1. Add avatar upload with multer: 2 MB limit, images only, random filenames. Try uploading a PDF and a 5 MB photo.
2. Replace `console.log` with pino, and make sure the `Authorization` header is redacted.
3. Add graceful shutdown. Start a slow route (`await new Promise(r => setTimeout(r, 5000))`), call it, press Ctrl+C immediately, and watch the request finish before the app exits.
4. Add `/api/health` that checks the database.
:::

:::quiz
Q: Why rename uploaded files with random names?
- Shorter names
- *The original name can contain paths like ../ or overwrite other files
> Never trust client-provided file names.

Q: Why not keep uploads on the server's disk on Render or Railway?
- Disks are slow
- *The disk is temporary and not shared between instances, so files disappear
> Use object storage like S3, R2 or Cloudinary.

Q: What does server.close() do during shutdown?
- Kills all requests immediately
- *Stops accepting new connections and waits for current requests to finish
> Then close the database and exit.

Q: Which should never be logged?
- The request path
- *Passwords and tokens
> Use pino's redact option.
:::

:::remember
- multer reads multipart uploads: limit size, allow-list types, random names, handle its errors.
- In production, store files in object storage (S3, R2, Cloudinary), not the server disk.
- morgan for request lines; pino for structured, levelled JSON logs with secrets redacted.
- Log and exit on uncaught errors; a process manager restarts the app.
- Graceful shutdown on SIGTERM/SIGINT: `server.close()` → close the DB → exit, with a timeout.
:::
