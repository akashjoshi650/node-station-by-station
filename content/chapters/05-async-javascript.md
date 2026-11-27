# Async JavaScript

:::learn
- Why backend code has to "wait" for things, and how JavaScript waits without freezing
- Callbacks, then Promises, then async/await: the same idea, getting easier
- Handling errors in async code
- Running several things at once with `Promise.all`
:::

This is one of the most important stations. **Almost everything a backend does involves waiting**: for the database, for a file, for another API. If async clicks, Node clicks.

## Why waiting matters

A database query might take 50 milliseconds. Reading a big file might take a second. Calling a payment API might take two. During that time, a server might receive **hundreds** of other requests.

:::analogy Think of a single waiter in a busy restaurant
A bad waiter takes your order, walks to the kitchen, and **stands there** until your food is ready, ignoring every other table. A good waiter gives the order to the kitchen, then serves other tables, and comes back when the kitchen rings the bell.

JavaScript in Node is the **good waiter**: it starts slow tasks, carries on with other work, and comes back when each task is done.
:::

```js
console.log("1. Order taken");
setTimeout(() => console.log("3. Food is ready!"), 2000);   // "ring the bell in 2 seconds"
console.log("2. Serving other tables");
```

Output:

```text
1. Order taken
2. Serving other tables
3. Food is ready!      ← two seconds later
```

The code **didn't wait** at `setTimeout`. It asked to be called back later and moved on. That's **asynchronous** (async) code.

[[fig:async-evolution|The same "wait for data" task written three ways: callbacks, Promises, async/await.]]

## Step 1: callbacks (the old way)

A **callback** is a function you hand over, saying "call this when you're done".

```js
const fs = require("fs");

fs.readFile("notes.txt", "utf8", (err, data) => {
  if (err) {
    console.error("Could not read file:", err.message);
    return;
  }
  console.log("File says:", data);
});

console.log("This prints FIRST, while the file is being read");
```

Node's old style: the callback's **first argument is the error** (or `null`), the second is the result.

### Callback hell

When one step depends on the previous one, callbacks nest deeper and deeper:

```js
getUser(id, (err, user) => {
  getOrders(user.id, (err, orders) => {
    getInvoice(orders[0].id, (err, invoice) => {
      sendEmail(user.email, invoice, (err) => {
        // ...this shape is called the "pyramid of doom"
      });
    });
  });
});
```

Hard to read, and error handling repeats at every level. Promises fixed this.

## Step 2: Promises

A **Promise** is an object that represents a value you'll get **later**. It's in one of three states:

| State | Means |
|---|---|
| **pending** | Still waiting |
| **fulfilled** (resolved) | Done, here's the value |
| **rejected** | Failed, here's the error |

:::analogy Think of a token at a food counter
You order and get a token (the Promise). It's "pending". When your number is called, it's "fulfilled" and you get your food. If they ran out, it's "rejected" with a reason.
:::

```js
const fs = require("fs/promises");     // the Promise version of fs

fs.readFile("notes.txt", "utf8")
  .then((data) => {
    console.log("File says:", data);
    return data.length;               // whatever you return goes to the next .then
  })
  .then((length) => console.log("Characters:", length))
  .catch((err) => console.error("Failed:", err.message))   // ONE catch for the whole chain
  .finally(() => console.log("Done either way"));
```

Making your own Promise (you'll rarely need to, but it shows how they work):

```js
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

wait(1000).then(() => console.log("One second later"));
```

## Step 3: async / await (the modern way)

`async`/`await` lets you write Promise code that **reads top to bottom**, like normal code.

```js
const fs = require("fs/promises");

async function showNote() {
  try {
    const data = await fs.readFile("notes.txt", "utf8");   // wait here (without freezing Node)
    console.log("File says:", data);
    console.log("Characters:", data.length);
  } catch (err) {
    console.error("Failed:", err.message);
  }
}

showNote();
```

The rules:

1. `await` can only be used inside an **`async` function** (or at the top level of an ES module).
2. `await somePromise` **pauses that function** until the Promise settles, then gives you the value.
3. While it's paused, **Node keeps doing other work** (serving other requests).
4. A rejected Promise becomes a **thrown error**, so you use normal `try/catch`.
5. An `async` function **always returns a Promise**.

The callback-hell example becomes:

```js
async function sendLatestInvoice(id) {
  const user = await getUser(id);
  const orders = await getOrders(user.id);
  const invoice = await getInvoice(orders[0].id);
  await sendEmail(user.email, invoice);
}
```

This is how **every Express route that talks to a database** will look:

```js
app.get("/api/notes/:id", async (req, res) => {
  const note = await Note.findById(req.params.id);   // wait for the database
  res.json(note);
});
```

## Doing several things at once: Promise.all

If two tasks **don't depend on each other**, don't wait for them one by one:

```js
// ❌ Slow: total time = time(a) + time(b)
const user = await getUser(id);
const settings = await getSettings(id);

// ✅ Fast: both start together; total time = the slower one
const [user2, settings2] = await Promise.all([getUser(id), getSettings(id)]);
```

| Helper | Waits for | If one fails |
|---|---|---|
| `Promise.all([...])` | all to succeed | rejects immediately |
| `Promise.allSettled([...])` | all to finish | gives you each result or error |
| `Promise.race([...])` | the first to finish | depends on the first |
| `Promise.any([...])` | the first to **succeed** | only fails if all fail |

## Common async mistakes

```js
// ❌ 1. Forgetting await: you get a Promise, not the data
const user = getUser(1);
console.log(user.name);      // undefined — user is a Promise!

// ✅
const user1 = await getUser(1);

// ❌ 2. await inside forEach doesn't wait
ids.forEach(async (id) => { await deleteNote(id); });
console.log("done");          // prints before the deletes finish

// ✅ use for...of (one by one) or Promise.all (all at once)
for (const id of ids) await deleteNote(id);
await Promise.all(ids.map((id) => deleteNote(id)));

// ❌ 3. No error handling: an unhandled rejection can crash Node
await riskyThing();

// ✅
try { await riskyThing(); } catch (err) { /* handle it */ }
```

:::try Try it yourself
1. Write `wait(ms)` that returns a Promise. Use it with `await` to print "3… 2… 1… Go!" one second apart.
2. Write `fakeFetchUser(id)` that resolves `{ id, name: "User " + id }` after 500 ms, but rejects with an Error if `id` is 0. Call it with try/catch for ids 1 and 0.
3. Fetch users 1, 2 and 3 with `Promise.all` and measure the time with `console.time("all")` / `console.timeEnd("all")`. Compare with awaiting them one by one.
:::

:::quiz
Q: What does `await` do?
- Freezes the whole Node process until the task finishes
- *Pauses only the current async function until the Promise settles, while Node handles other work
- Makes code run faster
> Node stays free to serve other requests while your function waits.

Q: What does an async function always return?
- undefined
- *A Promise
- The value you return, directly
> Even `return 5` inside an async function gives the caller a Promise that resolves to 5.

Q: Two independent database calls. Fastest way to wait for both?
- await one, then await the other
- *await Promise.all([a(), b()])
- setTimeout
> Promise.all starts them together.

Q: Why doesn't `await` work inside `array.forEach`?
- It does work
- *forEach doesn't wait for the async callbacks it starts
> Use for...of or Promise.all with map.
:::

:::remember
- Backends wait a lot (database, files, APIs). Async lets Node keep working while it waits.
- Callbacks → Promises → async/await: same idea, easier each time.
- A Promise is pending, fulfilled or rejected. `await` gets its value; `try/catch` handles rejections.
- Independent tasks: `await Promise.all([...])`.
- Don't forget `await`, and never use `await` inside `forEach`.
:::
