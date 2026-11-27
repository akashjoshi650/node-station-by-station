# How the Web Works

:::learn
- What clients and servers are
- What really happens when you type a web address and press Enter
- What URLs, IP addresses, DNS and HTTP are, in plain words
- What an API is, and what JSON looks like
:::

Before writing any code, let's understand the world your code will live in.

## Clients and servers

Every time you use the internet, two computers are talking:

- The **client** asks for something. Your browser, a phone app, or even another server can be a client.
- The **server** answers. It's a computer (usually in a data centre) running a program that waits for questions and sends back answers.

[[fig:client-server|A client sends a request; the server does some work (often with a database) and sends back a response.]]

:::analogy Think of a waiter and a kitchen
You (the client) tell the waiter what you want: a **request**. The kitchen (the server) prepares it, maybe fetching ingredients from the store room (the database), and the waiter brings back your food: a **response**. You never go into the kitchen yourself.
:::

**This question-and-answer pattern is the whole web.** As a backend developer, you write the program that runs on the server and decides how to answer each request.

## What happens when you visit a website

Say you type `https://shop.example.com/products?page=2` and press Enter.

[[fig:url-journey|The journey of a request: find the server's address, connect securely, send the request, get the response, show the page.]]

1. **The browser reads the URL** (the web address) and splits it into parts.
2. **DNS lookup:** computers find each other by **IP addresses** (like `93.184.216.34`), not names. The browser asks a **DNS server**, the internet's phone book, "what's the IP address of shop.example.com?"
3. **Connect:** the browser opens a connection to that IP address. With `https`, the two computers agree on a secret code first (**TLS encryption**), so nobody in between can read the messages.
4. **Send the request:** the browser sends an **HTTP request**: "GET /products?page=2, please".
5. **The server works:** your backend code runs. It might check who you are, ask the database for page 2 of the products, and build an answer.
6. **The response comes back:** "200 OK, here are the products".
7. **The browser shows it:** if it's HTML, the browser draws the page. If it's data (JSON), the frontend's JavaScript uses it to update the screen.

All of this usually takes less than a second.

## Reading a URL

```text
https://shop.example.com:443/products/42?color=red&size=m#reviews
└─┬─┘   └──────┬───────┘└┬┘└────┬────┘ └────────┬───────┘└──┬──┘
protocol    domain     port   path         query string     fragment
```

| Part | Example | Meaning |
|---|---|---|
| Protocol | `https` | The language and security: `https` is encrypted, `http` is not |
| Domain | `shop.example.com` | The server's name (DNS turns it into an IP address) |
| Port | `443` | Which "door" on the server. Usually hidden: 443 for https, 80 for http. Your local server will use doors like `3000` |
| Path | `/products/42` | Which thing you want. Your Express routes match this |
| Query string | `?color=red&size=m` | Extra options, as `key=value` pairs joined with `&` |
| Fragment | `#reviews` | A spot on the page; never sent to the server |

:::analogy Think of an address on a letter
The domain is the building, the port is the flat number, the path is the person's name, and the query string is a note: "please send it in red, size M".
:::

## HTTP: the language of requests

**HTTP** (HyperText Transfer Protocol) is the agreed format for these messages. A request says **what you want to do** with a **method**:

| Method | Means | Example |
|---|---|---|
| `GET` | Read something | Show me product 42 |
| `POST` | Create something new | Place a new order |
| `PUT` / `PATCH` | Update something (all of it / part of it) | Change my delivery address |
| `DELETE` | Remove something | Cancel my order |

And every response starts with a **status code**, a number that says how it went:

| Code range | Meaning | Common examples |
|---|---|---|
| **2xx** | Success | `200 OK`, `201 Created`, `204 No Content` |
| **3xx** | Go somewhere else | `301 Moved Permanently`, `304 Not Modified` |
| **4xx** | **You** (the client) made a mistake | `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found` |
| **5xx** | **The server** made a mistake | `500 Internal Server Error`, `503 Service Unavailable` |

You'll see the full details in station 10 ("HTTP deep dive").

## APIs and JSON

Most modern backends don't send whole web pages. They send **data**, and the frontend (a React app, a phone app) decides how to show it. A server that answers with data is called an **API** (Application Programming Interface).

:::analogy Think of an API as a restaurant menu
The menu lists exactly what you can order and how to ask for it. You don't need to know how the kitchen works inside. An API is a menu for programs: "send `GET /api/products` and you'll get the list of products".
:::

The data usually travels as **JSON** (JavaScript Object Notation), a simple text format that looks like this:

```json
{
  "id": 42,
  "name": "Running shoes",
  "price": 2499,
  "inStock": true,
  "colors": ["red", "black"],
  "seller": { "id": 7, "name": "FastFeet" }
}
```

- `{ }` holds an **object**: named values, written as `"key": value`.
- `[ ]` holds a **list** (an array).
- Values can be text in double quotes, numbers, `true`/`false`, `null`, objects or lists.

You'll read and write JSON every day as a backend developer.

## Frontend, backend and database together

| Layer | Runs on | Language | Job |
|---|---|---|---|
| Frontend | The user's browser or phone | HTML, CSS, JavaScript (React…) | Show things and react to taps and clicks |
| Backend | A server | JavaScript with **Node.js** (also Python, Java, Go…) | Business rules, security, talking to the database |
| Database | A database server | **SQL** | Store data safely and find it fast |

A developer who can do both frontend and backend is called **full-stack**.

:::try Try it yourself
1. Open any website, press **F12** (or right-click → Inspect) and open the **Network** tab. Reload the page. Every row is one request. Click one and look at its **method**, **status code** and **response**.
2. Open `https://jsonplaceholder.typicode.com/users/1` in your browser. That's a real API answering with JSON. Find the user's city.
:::

:::quiz
Q: What does DNS do?
- Encrypts your messages
- *Turns a domain name into an IP address, like a phone book
- Stores website files
> Computers connect using IP addresses; DNS looks up the address for a name.

Q: Which HTTP method do you use to create something new?
- GET
- *POST
- DELETE
> GET reads, POST creates, PUT/PATCH update, DELETE removes.

Q: A server answers with status 404. What does that mean?
- The server crashed
- *The thing you asked for wasn't found
- Everything worked
> 4xx means a problem with the request; 404 is "not found". 5xx means the server failed.

Q: In `/search?q=shoes&page=2`, what is `page=2`?
- The path
- *Part of the query string
- The port
> Everything after `?` is the query string: extra options as key=value pairs.
:::

:::remember
- Clients send requests; servers send responses. That's the whole web.
- A URL has a protocol, domain, (port), path and query string.
- DNS finds the server's IP address; HTTPS encrypts the conversation.
- HTTP methods say what you want (GET, POST, PATCH, DELETE); status codes say how it went (2xx ok, 4xx client error, 5xx server error).
- APIs send data, usually as JSON.
:::
