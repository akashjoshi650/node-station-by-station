# A Server Without Express

:::learn
- How to build a web server with only Node's built-in `http` module
- Routing, reading JSON bodies and sending responses by hand
- Why this gets painful quickly, and what Express does for you
:::

Express makes servers easy, but it's built on Node's own `http` module. Building one server by hand **once** makes everything in Express make sense.

## The smallest server

```js
// server.js
const http = require("node:http");

const server = http.createServer((req, res) => {
  // this function runs for EVERY request
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/plain");
  res.end("Hello from a raw Node server!");
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));
```

Run `node server.js` and open `http://localhost:3000`. You built a server in 7 lines.

- `req` (request) is what the client sent: method, URL, headers, body.
- `res` (response) is what you send back.
- `res.end()` finishes the response. **Every request must end with exactly one response**, or the browser keeps waiting.

## Routing by hand

```js
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end("<h1>Home</h1>");
  }

  if (req.method === "GET" && url.pathname === "/api/time") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ now: new Date().toISOString() }));
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});
```

## Reading a JSON body by hand

The request body arrives as a **stream** of chunks (station 9). You have to collect them yourself:

```js
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {                  // protect yourself: max ~1 MB
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}
```

## A tiny notes API, no Express

```js
const http = require("node:http");

let notes = [{ id: 1, title: "Learn Node" }];
let nextId = 2;

const send = (res, status, data) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(data === undefined ? "" : JSON.stringify(data));
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const match = url.pathname.match(/^\/api\/notes\/(\d+)$/);   // /api/notes/:id by hand

    if (req.method === "GET" && url.pathname === "/api/notes") return send(res, 200, notes);

    if (req.method === "POST" && url.pathname === "/api/notes") {
      const body = await readJsonBody(req);
      if (!body.title) return send(res, 400, { error: "title is required" });
      const note = { id: nextId++, title: body.title };
      notes.push(note);
      return send(res, 201, note);
    }

    if (req.method === "DELETE" && match) {
      const id = Number(match[1]);
      const before = notes.length;
      notes = notes.filter((n) => n.id !== id);
      return before === notes.length ? send(res, 404, { error: "Note not found" }) : send(res, 204);
    }

    send(res, 404, { error: "Route not found" });
  } catch (err) {
    send(res, 400, { error: err.message });
  }
});

server.listen(3000, () => console.log("http://localhost:3000"));
```

It works. But look at everything you had to do yourself.

## Why Express exists

| By hand | Express gives you |
|---|---|
| `if (req.method === ... && url.pathname === ...)` chains | `app.get("/api/notes", handler)` |
| Regular expressions for `/notes/:id` | `req.params.id` |
| Parsing `url.searchParams` | `req.query` |
| Collecting body chunks + `JSON.parse` + size limits | `express.json()` → `req.body` |
| `writeHead` + `JSON.stringify` + `end` | `res.status(201).json(note)` |
| Repeating auth/logging checks in every branch | **Middleware** that runs for many routes |
| One giant try/catch | Central error-handling middleware |
| Serving files by hand | `express.static("public")` |

:::analogy Think of cooking with and without a kitchen
The raw `http` module is cooking over a campfire: possible, and you learn a lot, but slow and messy. Express is a fitted kitchen: the same food, with proper tools in the right places.
:::

:::key Express is still Node underneath
`req` and `res` in Express are the **same objects** as here, with extra helper methods added. Everything you learned here still applies.
:::

:::try Try it yourself
Add `GET /api/notes/:id` (return one note or 404) and `PATCH /api/notes/:id` (change the title) to the raw server above. Test them with Thunder Client or curl. Notice how much code each route needs.
:::

:::quiz
Q: What happens if your handler never calls res.end()?
- Node ends it automatically
- *The client keeps waiting until it times out
> Every request needs exactly one finished response.

Q: Why is reading a POST body harder with the raw http module?
- POST bodies are encrypted
- *The body arrives as a stream of chunks you must collect and parse yourself
> express.json() does this for you.

Q: In Express, are req and res different objects from Node's?
- Yes, completely different
- *No, they're Node's objects with extra helper methods
> Express extends them with helpers like res.json() and req.params.
:::

:::remember
- `http.createServer((req, res) => {...})` runs your function for every request.
- Every request must end with one response (`res.end`).
- By hand you route with ifs, parse URLs, stream-read bodies and stringify JSON.
- Express wraps all of that: routing, params, body parsing, helpers, middleware, error handling.
:::
