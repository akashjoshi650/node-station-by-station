# Streams, Buffers and Blocking

:::learn
- What buffers are: how Node holds raw bytes
- Streams: processing big data piece by piece instead of all at once
- Piping streams together, e.g. compressing a file or streaming a video
- Blocking vs non-blocking code, and how to see the difference yourself
:::

## Buffers: raw bytes

Computers store everything as **bytes** (numbers from 0 to 255). Text, images, videos: all bytes. A **Buffer** is Node's container for raw bytes.

```js
const buf = Buffer.from("Hi!");
console.log(buf);              // <Buffer 48 69 21>  ← the bytes, shown in hexadecimal
console.log(buf.length);       // 3 bytes
console.log(buf.toString());   // "Hi!"
console.log(Buffer.from("नमस्ते").length);   // 18 — some characters take several bytes
```

When you read a file **without** `"utf8"`, you get a Buffer. You'll meet buffers with file uploads, images and encryption.

## Streams: one spoonful at a time

Reading a 4 GB video with `readFile` loads **all 4 GB into memory** before you can do anything. With many users, the server runs out of memory.

A **stream** processes data in small **chunks** as it arrives.

:::analogy Think of drinking through a straw
You don't need the whole glass in your mouth at once. Data flows a little at a time: you start using it immediately, and you never need much space. Watching a YouTube video while it's still downloading is streaming.
:::

There are four kinds:

| Stream | Does | Examples |
|---|---|---|
| **Readable** | You read from it | `fs.createReadStream`, an incoming request (`req`) |
| **Writable** | You write to it | `fs.createWriteStream`, the response (`res`) |
| **Duplex** | Both | A network socket |
| **Transform** | Changes data as it passes | `zlib.createGzip()` (compression) |

### Reading a big file chunk by chunk

```js
const fs = require("node:fs");

const stream = fs.createReadStream("big-log.txt", { encoding: "utf8" });
let lines = 0;

stream.on("data", (chunk) => {             // runs for each chunk (64 KB by default)
  lines += chunk.split("\n").length - 1;
});
stream.on("end", () => console.log("Lines:", lines));
stream.on("error", (err) => console.error(err.message));
```

### Piping: connecting streams like water pipes

```js
const fs = require("node:fs");
const zlib = require("node:zlib");
const { pipeline } = require("node:stream/promises");

// read → compress → write, without ever loading the whole file
await pipeline(
  fs.createReadStream("big-log.txt"),
  zlib.createGzip(),
  fs.createWriteStream("big-log.txt.gz")
);
console.log("Compressed!");
```

`pipeline` connects them, handles errors in any stage, and cleans up properly. Prefer it over the older `.pipe()`.

### Streaming a file to a user

```js
app.get("/download/report", (req, res) => {
  res.setHeader("Content-Type", "application/pdf");
  fs.createReadStream(path.join(__dirname, "report.pdf")).pipe(res);   // res is a writable stream
});
```

The user starts receiving the file immediately, and your server's memory use stays tiny. (Express's `res.download()` and `res.sendFile()` stream for you.)

## Blocking vs non-blocking: see it yourself

Remember the golden rule: **don't block the event loop**. Here's a server you can try:

```js
const express = require("express");
const fs = require("node:fs");
const app = express();

app.get("/fast", (req, res) => res.send("I answer instantly"));

app.get("/block", (req, res) => {
  const end = Date.now() + 5000;
  while (Date.now() < end) {}             // ❌ synchronous: hogs the only thread for 5 s
  res.send("Blocked for 5 seconds");
});

app.get("/wait", async (req, res) => {
  await new Promise((r) => setTimeout(r, 5000));   // ✅ asynchronous: the thread is free
  res.send("Waited 5 seconds without blocking");
});

app.listen(3000, () => console.log("http://localhost:3000"));
```

1. Open `/block` in one tab, then **immediately** open `/fast` in another. `/fast` hangs until `/block` finishes, because the only thread was busy.
2. Now try `/wait`, then `/fast`. `/fast` answers instantly, because waiting with a timer doesn't block.

| Blocking (synchronous) | Non-blocking (asynchronous) |
|---|---|
| `fs.readFileSync` | `await fs.promises.readFile` |
| A huge `for` loop over millions of items | Break it up, or move it to a worker thread |
| `crypto.pbkdf2Sync`, `bcrypt.hashSync` | `crypto.pbkdf2` (callback/promisified), `await bcrypt.hash` |
| `JSON.parse` of a 200 MB string | Stream-parse it, or limit request sizes |

### When you really need heavy CPU work

Move it **off** the main thread with **worker threads** (`node:worker_threads`), a job queue (like BullMQ with Redis) processed by a separate worker process, or a service in another language. For most APIs you won't need this: databases do the heavy lifting.

:::try Try it yourself
1. Create a big file: `node -e "require('fs').writeFileSync('big.txt', 'hello world\n'.repeat(5_000_000))"`.
2. Count its lines with `readFile`, then with `createReadStream`. Compare `process.memoryUsage().rss` after each.
3. Compress it with `pipeline` + `zlib.createGzip()` and compare file sizes.
4. Run the blocking server above and try the `/block` then `/fast` experiment.
:::

:::quiz
Q: Why stream a 4 GB file instead of readFile?
- Streams are a newer API
- *readFile loads all 4 GB into memory; streams process small chunks
- readFile can't read videos
> Streams keep memory use small and start work immediately.

Q: What does pipeline(read, gzip, write) do?
- Runs three programs
- *Connects streams so data flows from reading, through compression, into writing, with error handling
> It's the safe way to connect streams.

Q: You open /block then /fast in the demo server. What happens?
- Both answer instantly
- */fast waits until /block's synchronous loop finishes
> The single thread is busy, so nothing else can run.
:::

:::remember
- A Buffer holds raw bytes; text, images and files are all bytes.
- Streams process data in chunks: readable, writable, duplex, transform.
- Connect streams with `pipeline()`; `req` and `res` are streams too.
- Synchronous heavy work blocks every user; use async APIs, streams, or worker threads.
:::
