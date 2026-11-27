# Core Modules

:::learn
- The built-in modules every Node developer uses: `fs`, `path`, `os`, `events`, `url`
- Reading and writing files the modern way
- The `process` object: arguments, environment, exit codes
- Environment variables and `.env` files: keeping secrets out of your code
:::

Node comes with **core modules**: tools that are built in, so you don't install them. Import them with the `node:` prefix to make it clear they're built in.

```js
const fs = require("node:fs/promises");
const path = require("node:path");
```

## fs: working with files

`fs` (file system) reads, writes and manages files. Use the **Promise** version (`fs/promises`) with `async/await`.

```js
const fs = require("node:fs/promises");

async function main() {
  // write (creates or replaces the file)
  await fs.writeFile("notes.txt", "First note\n");

  // add to the end
  await fs.appendFile("notes.txt", "Second note\n");

  // read
  const text = await fs.readFile("notes.txt", "utf8");   // "utf8" gives text instead of raw bytes
  console.log(text);

  // folders
  await fs.mkdir("backups", { recursive: true });        // no error if it already exists
  const files = await fs.readdir(".");
  console.log(files);

  // copy, rename, delete
  await fs.copyFile("notes.txt", "backups/notes.txt");
  await fs.rename("notes.txt", "notes-old.txt");
  await fs.rm("notes-old.txt");

  // does a file exist?
  try {
    await fs.access("config.json");
    console.log("config.json exists");
  } catch {
    console.log("config.json is missing");
  }
}

main().catch(console.error);
```

### A tiny JSON "database" in a file

```js
const DB = path.join(__dirname, "notes.json");

async function loadNotes() {
  try {
    return JSON.parse(await fs.readFile(DB, "utf8"));
  } catch {
    return [];                       // no file yet → empty list
  }
}

async function saveNotes(notes) {
  await fs.writeFile(DB, JSON.stringify(notes, null, 2));
}
```

Fine for learning; for real apps you'll use a database (the SQL line).

:::warn Sync versions block the event loop
`fs.readFileSync` exists too. It's OK in a startup script, but **never inside a request handler**: it freezes the whole server while it reads.
:::

## path: building file paths safely

Windows uses `\` in paths, Mac and Linux use `/`. `path` handles the difference for you.

```js
const path = require("node:path");

path.join(__dirname, "uploads", "photo.jpg");   // the right separator for this OS
path.resolve("src", "app.js");                  // an absolute path
path.basename("/a/b/photo.jpg");                // "photo.jpg"
path.extname("photo.jpg");                      // ".jpg"
path.dirname("/a/b/photo.jpg");                 // "/a/b"
```

:::tip Always use __dirname, not "./"
`"./data.json"` is relative to **where you ran `node` from**, not where the file is. `path.join(__dirname, "data.json")` always points next to the current file. (In ES Modules: `import.meta.dirname`.)
:::

## os: information about the computer

```js
const os = require("node:os");
os.platform();     // "win32", "darwin" (Mac), "linux"
os.cpus().length;  // number of CPU cores
os.totalmem();     // memory in bytes
os.homedir();      // the user's home folder
```

## events: EventEmitter

Many Node objects **emit events** ("something happened!") that you can listen to. Servers emit `"request"`, streams emit `"data"`. You can make your own:

```js
const { EventEmitter } = require("node:events");

const orders = new EventEmitter();

orders.on("placed", (order) => console.log("Send confirmation email to", order.email));
orders.on("placed", (order) => console.log("Notify the kitchen about order", order.id));

orders.emit("placed", { id: 101, email: "asha@example.com" });   // both listeners run
```

:::analogy Think of a doorbell
`emit` presses the bell; every listener attached with `on` hears it and does their job. The person ringing doesn't need to know who's listening.
:::

## process: about the running program

`process` is available everywhere, no import needed.

```js
process.argv;        // command-line arguments: node app.js hello → [..., "hello"]
process.env;         // environment variables (see below)
process.cwd();       // the folder you ran node from
process.pid;         // this process's ID
process.memoryUsage().heapUsed;   // memory in use
process.uptime();    // seconds since it started

process.exit(1);     // stop now; 0 = success, anything else = error

process.on("SIGINT", () => {       // Ctrl + C
  console.log("Shutting down…");
  process.exit(0);
});
```

## Environment variables: secrets and settings

Your database password should **never** be written in your code (it would end up on GitHub). Settings that change between your laptop and the real server also shouldn't be hard-coded. Use **environment variables**: values given to the program from outside.

```js
const port = process.env.PORT || 3000;
const dbPassword = process.env.DB_PASSWORD;
```

### .env files

During development, keep them in a `.env` file in your project folder:

```bash
# .env   ← add this file to .gitignore!
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=supersecret
DB_NAME=notes_app
JWT_SECRET=change-me-to-a-long-random-string
```

Load it in one of two ways:

```bash
# 1. Built into Node (20.6+): no package needed
node --env-file=.env src/server.js
```

```js
// 2. The classic dotenv package (npm install dotenv), at the very top of your entry file
require("dotenv").config();
```

Then commit a **`.env.example`** file with the same keys but fake values, so teammates know what to fill in.

:::key Validate your config at startup
If a required variable is missing, crash **immediately** with a clear message, not later in the middle of a request:
```js
for (const key of ["DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET"]) {
  if (!process.env[key]) throw new Error(`Missing environment variable: ${key}`);
}
```
:::

## url: reading URLs

```js
const url = new URL("https://shop.example.com/products?color=red&page=2");
url.pathname;                    // "/products"
url.searchParams.get("color");   // "red"
url.searchParams.get("page");    // "2"
```

`URL` is global in Node; you'll use it in the raw server in station 11.

:::try Try it yourself
1. Write `todo.js` that reads a command from `process.argv`: `node todo.js add "Buy milk"`, `node todo.js list`, `node todo.js done 1`. Store todos in `todos.json` next to the script using `path.join(__dirname, ...)`.
2. Read a `GREETING` from a `.env` file with `node --env-file=.env` and print it when listing todos.
:::

:::quiz
Q: Why use path.join(__dirname, "data.json") instead of "./data.json"?
- It's shorter
- *"./" is relative to where you ran node; __dirname is the file's own folder
- "./" doesn't work on Mac
> __dirname makes the path independent of the terminal's current folder.

Q: Where should your database password live?
- In app.js
- In package.json
- *In an environment variable (a .env file in development, never committed)
> Code goes to GitHub; secrets stay in the environment.

Q: Is fs.readFileSync OK inside an Express route?
- Yes
- *No, it blocks the event loop for every user
> Use fs/promises with await inside request handlers.
:::

:::remember
- Core modules are built in: `fs/promises`, `path`, `os`, `events`, `url`, plus the global `process`.
- Use `fs/promises` + `await`; avoid `*Sync` functions in request handlers.
- Build paths with `path.join(__dirname, ...)`.
- EventEmitter: `emit` an event, `on` to listen.
- Secrets and settings go in environment variables (`.env`, gitignored); load with `--env-file` or dotenv; validate at startup.
:::
