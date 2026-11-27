# JavaScript for the Backend

:::learn
- The modern JavaScript you'll see in every Express project
- Destructuring, spread, optional chaining and `??`
- map, filter, find, reduce and sort: transforming lists of data
- JSON: turning objects into text and back
- Classes and errors: `throw`, `try/catch`, and custom error types
:::

## Destructuring: unpacking values

Destructuring pulls values out of an object or array into variables in one line.

:::analogy Think of unpacking a tiffin box
Instead of "open the box, take out the roti, then take out the dal", you say "give me the roti and the dal" in one go.
:::

```js
const user = { id: 7, name: "Asha", email: "asha@example.com", role: "admin" };

// Without destructuring
const name1 = user.name;
const email1 = user.email;

// With destructuring — same thing, one line
const { name, email } = user;

// Rename while unpacking, and give a default
const { role: userRole, plan = "free" } = user;   // userRole = "admin", plan = "free"

// Arrays: by position
const [first, second] = ["gold", "silver", "bronze"];   // first = "gold"
```

You'll see this in **every** Express route:

```js
app.post("/api/notes", (req, res) => {
  const { title, body } = req.body;      // pull fields out of the request body
  const { id } = req.params;             // pull :id out of the URL
  const { page = 1 } = req.query;        // ?page=… with a default
});
```

## Spread and rest: `...`

```js
// Spread: copy everything into a new object/array
const defaults = { theme: "light", pageSize: 10 };
const settings = { ...defaults, pageSize: 20 };   // { theme: "light", pageSize: 20 } — later keys win

const a = [1, 2];
const b = [...a, 3, 4];                           // [1, 2, 3, 4]

// Rest: collect "everything else"
const { password, ...safeUser } = { id: 1, email: "a@b.com", password: "hash" };
console.log(safeUser);    // { id: 1, email: "a@b.com" } — handy for removing secrets before sending a user!
```

## Optional chaining `?.` and nullish coalescing `??`

```js
const order = { customer: null };

order.customer.name;          // ❌ crashes: Cannot read properties of null
order.customer?.name;         // ✅ undefined instead of a crash

const limit = req.query.limit ?? 10;     // use 10 only if limit is null or undefined
const count = 0;
console.log(count || 5);   // 5  (|| replaces ANY falsy value, even 0)
console.log(count ?? 5);   // 0  (?? keeps 0 and "")
```

## Array methods: the backend developer's toolbox

Data from databases and APIs arrives as **arrays of objects**. These methods transform them. They **don't change** the original array; they return a new one.

```js
const orders = [
  { id: 1, customer: "Asha", total: 1200, status: "paid" },
  { id: 2, customer: "Ravi", total: 300, status: "pending" },
  { id: 3, customer: "Meera", total: 4500, status: "paid" },
];

// map: transform EVERY item → same number of items
const ids = orders.map((o) => o.id);                         // [1, 2, 3]
const summaries = orders.map((o) => `${o.customer}: ₹${o.total}`);

// filter: keep only items that pass a test
const paid = orders.filter((o) => o.status === "paid");      // orders 1 and 3

// find: the FIRST item that matches (or undefined)
const order2 = orders.find((o) => o.id === 2);

// some / every: yes-or-no questions
const anyPending = orders.some((o) => o.status === "pending");   // true
const allPaid = orders.every((o) => o.status === "paid");        // false

// reduce: boil a list down to one value
const revenue = paid.reduce((sum, o) => sum + o.total, 0);       // 5700

// sort: CHANGES the array, so copy first
const biggestFirst = [...orders].sort((x, y) => y.total - x.total);

// chain them
const bigPaidCustomers = orders
  .filter((o) => o.status === "paid" && o.total > 1000)
  .map((o) => o.customer);                                        // ["Asha", "Meera"]
```

:::key The three lines you'll write constantly
```js
const added = [...items, newItem];                                        // add
const removed = items.filter((i) => i.id !== id);                         // delete
const updated = items.map((i) => (i.id === id ? { ...i, ...changes } : i));   // update
```
:::

## Objects: looping and checking

```js
const scores = { asha: 90, ravi: 72 };

Object.keys(scores);       // ["asha", "ravi"]
Object.values(scores);     // [90, 72]
Object.entries(scores);    // [["asha", 90], ["ravi", 72]]

for (const [name, score] of Object.entries(scores)) {
  console.log(name, score);
}

"asha" in scores;          // true — does this key exist?
```

## JSON: objects ↔ text

Objects live in memory. To **send** them over the internet or **save** them to a file, you turn them into text: JSON.

```js
const note = { id: 1, title: "Buy milk", done: false };

const text = JSON.stringify(note);          // '{"id":1,"title":"Buy milk","done":false}'
const pretty = JSON.stringify(note, null, 2);   // nicely indented
const back = JSON.parse(text);              // text → object again
```

:::warn JSON.parse can crash
`JSON.parse("not json")` throws an error. When parsing anything that came from outside (a file, a request), wrap it in `try/catch`. Express's `express.json()` middleware does this for request bodies.
:::

## Classes: blueprints for objects

A **class** is a blueprint. You'll mostly see them for **custom errors** in backends.

```js
class Product {
  constructor(name, price) {
    this.name = name;
    this.price = price;
  }
  priceWithTax() {
    return Math.round(this.price * 1.18);
  }
}

const pen = new Product("Pen", 10);
pen.priceWithTax();   // 12
```

## Errors: throw, try and catch

When something goes wrong, code **throws** an error. If nobody **catches** it, the program crashes.

```js
function withdraw(balance, amount) {
  if (amount > balance) {
    throw new Error("Insufficient balance");     // stop here and report a problem
  }
  return balance - amount;
}

try {
  const newBalance = withdraw(500, 800);
  console.log(newBalance);                       // skipped, because the line above threw
} catch (err) {
  console.log("Something went wrong:", err.message);   // "Insufficient balance"
} finally {
  console.log("Runs no matter what");
}
```

### A custom error class (used in almost every Express app)

```js
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);                 // sets this.message
    this.statusCode = statusCode;   // e.g. 404 for "not found"
  }
}

throw new AppError("Note not found", 404);
```

Later, one central "error handler" will turn these into proper HTTP responses (station 15).

## Dates

```js
const now = new Date();
now.toISOString();             // "2026-11-27T03:15:00.000Z" — the format to store and send
now.getFullYear();             // 2026
new Date("2026-12-25").getTime() - Date.now();   // milliseconds until Christmas
```

:::tip Store dates in UTC
Save and send dates as ISO strings in UTC (`toISOString()`). Convert to the user's local time only when **showing** them.
:::

:::try Try it yourself
Using the `orders` array above, write code that:
1. Prints the total revenue from paid orders.
2. Creates a new array of `{ customer, total }` for orders over ₹1000, sorted biggest first.
3. Removes the `status` field from every order using destructuring and rest.
4. Turns the result into pretty JSON and prints it.
:::

:::quiz
Q: What does `const { password, ...rest } = user` give you in `rest`?
- Only the password
- *Every property of user except password
- An error
> Rest collects "everything else": perfect for removing secrets before sending a user.

Q: Which method returns the first matching item?
- filter
- *find
- map
> find returns one item (or undefined); filter always returns an array.

Q: What does JSON.stringify do?
- Checks if JSON is valid
- *Turns a JavaScript value into JSON text
- Turns JSON text into an object
> stringify: object → text. parse: text → object.

Q: What happens to code after a `throw` inside a try block?
- It runs normally
- *It's skipped; execution jumps to catch
> throw stops the current flow and hands control to the nearest catch.
:::

:::remember
- Destructuring unpacks values: `const { title } = req.body`.
- Spread copies (`{ ...obj }`); rest collects the remainder (great for removing `password`).
- `?.` avoids crashes on missing values; `??` gives defaults only for null/undefined.
- map, filter, find, reduce, sort transform arrays of objects (copy before sort).
- JSON.stringify / JSON.parse convert between objects and text.
- `throw` reports errors; `try/catch` handles them; custom error classes carry a status code.
:::
