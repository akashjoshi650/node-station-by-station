# HTTP Deep Dive

:::learn
- The exact shape of an HTTP request and response
- Every method and status code you'll use, and when
- The headers you should recognise
- CORS, explained properly (and why the browser blocks your API)
- Content types: JSON, forms and file uploads
:::

## A request and a response, up close

HTTP messages are just **text** with a fixed layout. Here's a real request your browser might send:

```http
POST /api/notes HTTP/1.1
Host: api.example.com
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Accept: application/json
User-Agent: Mozilla/5.0 ...

{"title": "Buy milk", "body": "2 litres"}
```

And the server's response:

```http
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Location: /api/notes/57
Content-Length: 62

{"id": 57, "title": "Buy milk", "body": "2 litres", "pinned": false}
```

[[fig:http-anatomy|Both requests and responses have a first line, headers, an empty line, and an optional body.]]

| Part | Request | Response |
|---|---|---|
| **First line** | Method, path, HTTP version | HTTP version, status code, reason |
| **Headers** | Extra information as `Name: value` lines | Same |
| **Blank line** | Separates headers from the body | Same |
| **Body** | Data you send (POST/PUT/PATCH) | The data or page you get back |

Build your own requests and see the raw text and the server's answer:

[[demo:requestbuilder]]

## Methods

| Method | Purpose | Has a body? | Safe? | Idempotent? |
|---|---|---|---|---|
| `GET` | Read | No | ✅ | ✅ |
| `POST` | Create / run an action | Yes | ❌ | ❌ |
| `PUT` | Replace a whole thing | Yes | ❌ | ✅ |
| `PATCH` | Change some fields | Yes | ❌ | usually |
| `DELETE` | Remove | Rarely | ❌ | ✅ |
| `HEAD` | Like GET but only headers | No | ✅ | ✅ |
| `OPTIONS` | "What am I allowed to do?" (used by CORS) | No | ✅ | ✅ |

- **Safe** = doesn't change anything on the server.
- **Idempotent** = doing it twice has the same effect as once. Deleting note 5 twice still leaves it deleted. Creating twice makes two notes, so POST isn't idempotent.

## Status codes you'll actually use

| Code | Name | Use it when |
|---|---|---|
| **200** | OK | A successful GET, PATCH or PUT |
| **201** | Created | A POST created something (include the new item) |
| **204** | No Content | Success with nothing to send back (often DELETE) |
| **301 / 302** | Moved / Found | Redirects |
| **304** | Not Modified | The browser's cached copy is still fine |
| **400** | Bad Request | Invalid input: missing fields, wrong format |
| **401** | Unauthorized | **Not logged in** (no or bad credentials) |
| **403** | Forbidden | Logged in, but **not allowed** |
| **404** | Not Found | The resource doesn't exist |
| **409** | Conflict | Clashes with existing data (email already registered) |
| **413** | Payload Too Large | The upload or body is too big |
| **422** | Unprocessable Entity | Well-formed but fails validation (some APIs use 400 for this) |
| **429** | Too Many Requests | Rate limit hit |
| **500** | Internal Server Error | Your code crashed (never on purpose) |
| **503** | Service Unavailable | Down for maintenance or overloaded |

:::key 401 vs 403
**401** = "who are you?" (log in first). **403** = "I know who you are, and you can't do this" (e.g. a normal user trying an admin action).
:::

## Headers you should recognise

| Header | Direction | Meaning |
|---|---|---|
| `Content-Type` | both | The format of the body: `application/json`, `text/html`, `multipart/form-data` |
| `Content-Length` | both | Size of the body in bytes |
| `Accept` | request | Formats the client can handle |
| `Authorization` | request | Credentials, e.g. `Bearer <token>` |
| `Cookie` | request | Cookies the browser stored for this site |
| `Set-Cookie` | response | Asks the browser to store a cookie |
| `Location` | response | Where the new resource is, or where to redirect |
| `Cache-Control` | response | How long it may be cached |
| `Origin` | request | Which website made the request (used by CORS) |
| `Access-Control-Allow-Origin` | response | Which websites may read this response (CORS) |
| `User-Agent` | request | Which browser/app is asking |

## CORS, explained properly

You build an API on `http://localhost:3000` and a React app on `http://localhost:5173`. The React app calls your API and the browser console shows:

```text
Access to fetch at 'http://localhost:3000/api/notes' from origin 'http://localhost:5173'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present.
```

### Why it happens

An **origin** is protocol + domain + port. `http://localhost:5173` and `http://localhost:3000` are **different origins**. Browsers follow the **same-origin policy**: a page may only **read** responses from its own origin, unless the server says otherwise. This stops a random website from reading your bank's API using your logged-in cookies.

**CORS** (Cross-Origin Resource Sharing) is how a server says "this other origin is allowed".

:::analogy Think of a building's guest list
The browser is a security guard. When a page from origin A asks to read data from origin B, the guard checks B's guest list (the `Access-Control-Allow-Origin` header). If A isn't on it, the guard blocks the answer, even though the request actually reached the server.
:::

[[fig:cors|For non-simple requests the browser first sends an OPTIONS "preflight". Only if the server's answer allows the origin does it send the real request.]]

### Preflight requests

For requests that could change data or use custom headers (e.g. `PATCH`, `DELETE`, `Content-Type: application/json`, `Authorization`), the browser first sends an **OPTIONS** request ("preflight") to ask permission, then the real request.

### Fixing it in Express

```js
const cors = require("cors");

app.use(cors({
  origin: ["http://localhost:5173", "https://myapp.com"],   // who may call
  credentials: true,                                         // allow cookies
}));
```

:::warn CORS is enforced by browsers only
Postman, curl and other servers ignore CORS completely. It protects **users' browsers**, not your API. Real protection still comes from authentication. And don't use `origin: "*"` together with cookies; list your real frontend origins.
:::

## Content types and how Express reads them

| Body format | `Content-Type` | Sent by | Express parser |
|---|---|---|---|
| JSON | `application/json` | `fetch` with `JSON.stringify`, Postman | `express.json()` |
| Form fields | `application/x-www-form-urlencoded` | A plain HTML `<form>` | `express.urlencoded({ extended: true })` |
| Files + fields | `multipart/form-data` | Forms with file inputs | `multer` (station 27) |
| Plain text | `text/plain` | Rarely | `express.text()` |

If `req.body` is `undefined` in your route, you almost always forgot the parser, or the client sent the wrong `Content-Type`.

### Sending requests from code

```js
// from a frontend or another Node service (fetch is built into Node 18+)
const res = await fetch("http://localhost:3000/api/notes", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ title: "Buy milk" }),
});
if (!res.ok) throw new Error(`Request failed: ${res.status}`);
const note = await res.json();
```

```bash
# from the terminal with curl
curl -X POST http://localhost:3000/api/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"Buy milk"}'
```

:::try Try it yourself
1. Open your browser's DevTools → Network tab on any site. Click a request and find its method, status, `Content-Type` and `Set-Cookie` headers.
2. With curl, request `https://jsonplaceholder.typicode.com/posts/1` with `-i` to see the response headers.
3. Send a POST to `https://jsonplaceholder.typicode.com/posts` with a JSON body. What status code comes back?
:::

:::quiz
Q: A user who isn't logged in calls a protected endpoint. Which status?
- 403
- *401
- 404
> 401 = not authenticated. 403 = authenticated but not allowed.

Q: A POST created a new note. Best status code?
- 200
- *201 Created
- 204
> 201 says something new was created; include it (and often a Location header).

Q: Why does the browser block your React app from reading your API on another port?
- The API crashed
- *Different origins; the server didn't send an Access-Control-Allow-Origin header allowing it
- React doesn't support fetch
> Fix it with the cors middleware listing your frontend origin.

Q: req.body is undefined in an Express POST route. Most likely cause?
- The database is down
- *express.json() isn't set up, or the client didn't send Content-Type: application/json
> Express only fills req.body after a matching body parser runs.
:::

:::remember
- HTTP messages: first line, headers, blank line, body.
- Methods: GET read, POST create, PUT replace, PATCH update, DELETE remove.
- Status: 2xx success, 4xx client mistake (400, 401, 403, 404, 409, 429), 5xx server mistake.
- CORS is the browser asking "may this origin read that origin?"; fix it with the `cors` middleware and a list of allowed origins.
- Match `Content-Type` to the parser: `express.json()`, `express.urlencoded()`, multer.
:::
