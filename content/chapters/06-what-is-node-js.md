# What is Node.js?

:::learn
- What Node.js is, and why it's popular for backends
- How Node handles thousands of users with a single thread
- The event loop, explained with a restaurant, and seen live
- What Node is good at, and what it isn't
:::

## Node in one sentence

**Node.js is a program that runs JavaScript outside the browser**, with extra powers browsers don't have: reading and writing files, talking to databases, and listening for network requests.

It was created in 2009 by taking **V8**, the super-fast JavaScript engine from Google Chrome, and wrapping it with tools for servers.

| | JavaScript in a browser | JavaScript in Node.js |
|---|---|---|
| Runs | Inside a web page | On your computer or a server |
| Can access | The page (DOM), `window`, `document` | Files, network, operating system, `process` |
| Can't access | Your files directly (for safety) | `window`, `document` (there's no page) |
| Typical job | Make pages interactive | Build APIs, servers, tools, scripts |

## Why companies use Node

- **One language everywhere**: JavaScript on the frontend and the backend, so a team can share code and skills.
- **Great at waiting**: perfect for APIs that mostly wait for databases and other services.
- **npm**: the biggest library collection in the world. There's a package for almost anything.
- **Fast to build with**: Netflix, PayPal, LinkedIn, Uber and Walmart all run Node services.

## The big idea: one thread, never waiting

Many traditional servers create a separate **thread** (a worker) for each user. Thousands of users = thousands of threads, each mostly sitting idle while waiting for the database.

Node uses **one main thread** for your JavaScript, plus a smart system that hands slow work (files, network, database) to the operating system and a small helper pool, then picks up the results when they're ready.

:::analogy Think of one brilliant waiter
A restaurant with one waiter sounds slow. But this waiter never stands still: they take an order, hand it to the kitchen, take the next order, deliver a ready dish, clear a table… The **kitchen** (the operating system and helper threads) does the slow cooking. As long as the waiter never stops to cook something themselves, one waiter can serve a huge restaurant.
:::

## The event loop

The **event loop** is how that one waiter decides what to do next. Here's the simplified picture:

[[fig:event-loop|Synchronous code runs first on the call stack. Finished async tasks wait in queues; the event loop moves them onto the stack when it's empty. Promise callbacks (microtasks) go before timers.]]

1. **Call stack**: the code running right now. Node runs your file top to bottom.
2. **Slow tasks** (timers, file reads, database queries, network) are handed off. Node doesn't wait.
3. When a slow task finishes, its callback joins a **queue**.
4. **Whenever the call stack is empty**, the event loop takes the next callback from a queue and runs it.
5. **Microtasks first**: Promise callbacks (`.then`, code after `await`) jump ahead of timers and I/O callbacks.

Predict the order, then press play:

[[demo:eventloop]]

```js
console.log("A");
setTimeout(() => console.log("B (timer)"), 0);
Promise.resolve().then(() => console.log("C (promise)"));
console.log("D");
// Output: A, D, C (promise), B (timer)
```

Even with `0` milliseconds, the timer waits until the current code **and** all microtasks are finished.

## The golden rule: don't block the event loop

Because there's only **one** waiter, if your code does something **slow and synchronous** (a giant calculation, `readFileSync` on a huge file, a loop over millions of items), **everyone else waits**. No other request can be answered until it's done.

```js
app.get("/slow", (req, res) => {
  const start = Date.now();
  while (Date.now() - start < 5000) {}   // ❌ busy-wait 5 seconds: the whole server freezes
  res.send("done");
});
```

You'll see this for yourself in station 9 ("Streams and blocking").

## What Node is good and less good at

| Great for | Less ideal for |
|---|---|
| REST and GraphQL APIs | Heavy number-crunching (video encoding, machine learning training) |
| Real-time apps: chat, live dashboards, games (WebSockets) | Long CPU-bound tasks on the main thread (use worker threads or another service) |
| Streaming data (uploads, video) | |
| Command-line tools and scripts | |
| Server-side rendering (Next.js runs on Node) | |

## Running Node code

```bash
node app.js              # run a file
node --watch app.js      # run it and restart automatically when you save (Node 22+)
node                     # open the REPL playground
```

Two values exist in every Node file (with CommonJS modules, explained next station):

```js
console.log(__dirname);    // the folder this file is in
console.log(__filename);   // the full path of this file
console.log(process.version);   // which Node version is running
```

:::quiz
Q: What is Node.js?
- A new programming language
- *A runtime that runs JavaScript outside the browser, built on Chrome's V8 engine
- A database
> Node runs JavaScript on servers and computers, with access to files and the network.

Q: How does Node serve many users with one main thread?
- It creates a new thread for every user
- *It hands slow I/O to the system and uses the event loop to run callbacks when results are ready
- It doesn't; it handles one user at a time
> The single thread never waits for I/O; it keeps handling other work.

Q: In what order do these print: log("A"); setTimeout(log B, 0); Promise.then(log C); log("D")?
- A, B, C, D
- *A, D, C, B
- A, C, D, B
> Synchronous code first, then microtasks (Promises), then timers.

Q: What's the worst thing you can do in a Node server?
- Use async/await
- *Run a long synchronous task that blocks the event loop
- Use console.log
> While the one thread is busy, no other request can be answered.
:::

:::remember
- Node = JavaScript outside the browser, on V8, with files, network and OS access.
- One main thread + the event loop: start slow tasks, keep working, run callbacks when they finish.
- Order: synchronous code → microtasks (Promises/await) → timers and I/O callbacks.
- Never block the event loop with long synchronous work.
- `node --watch app.js` restarts on save.
:::
