# Practice Exercises

:::learn
- 12 Node and Express exercises, from "predict the output" to "build without looking"
- 15 SQL exercises on a shop database you can run right here in the page
- Full solutions, hidden until you click
:::

:::key The rule
Try each exercise for **at least 10 minutes** before opening the solution. Struggling is where the learning happens. Looking too early feels productive but teaches very little.
:::

## Node and Express

### Exercise 1: predict the output

What does this print, and in what order? Write your answer down first.

```js
console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
(async () => {
  console.log("E");
  await null;
  console.log("F");
})();
console.log("G");
```

<details markdown="1">
<summary>Solution</summary>

**A E G C F B**

- A, E and G are synchronous. An async function runs synchronously until its first `await`, so E prints straight away.
- C and F are **microtasks** (promise callbacks), queued in that order. They run as soon as the synchronous code finishes.
- B is a timer callback (a **macrotask**). It runs after all microtasks, even with a 0 ms delay.

</details>

### Exercise 2: a request-logger middleware

Write a middleware that logs `METHOD URL STATUS TIMEms` for every request, for example `GET /api/notes 200 3.2ms`.

<details markdown="1">
<summary>Solution</summary>

```js
function requestLogger(req, res, next) {
  const start = performance.now();
  res.on("finish", () => {                       // fires after the response is sent
    const ms = (performance.now() - start).toFixed(1);
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
}
app.use(requestLogger);
```

The status code isn't known until the handler responds, which is why we wait for the `finish` event instead of logging immediately.

</details>

### Exercise 3: a route with validation

Build `GET /api/calc/add?a=2&b=3`, which returns `{ "result": 5 }`. If `a` or `b` is missing or isn't a number, return 400.

<details markdown="1">
<summary>Solution</summary>

```js
const isNumber = (v) => typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v));

app.get("/api/calc/add", (req, res) => {
  const { a, b } = req.query;
  if (!isNumber(a) || !isNumber(b)) {
    return res.status(400).json({ error: "a and b must be numbers" });
  }
  res.json({ result: Number(a) + Number(b) });
});
```

Traps: query values are strings (`"2" + "3"` is `"23"`), `Number("")` is `0`, and `Number("abc")` is `NaN`.

</details>

### Exercise 4: find the five bugs

```js
app.get("/api/users/:id", async (req, res) => {
  const rows = pool.query(`SELECT * FROM users WHERE id = ${req.params.id}`);
  if (rows.length === 0) {
    res.status(404).json({ error: "Not found" });
  }
  res.json(rows[0]);
});
```

<details markdown="1">
<summary>Solution</summary>

1. **Missing `await`**: `rows` is a Promise, not data.
2. **mysql2 returns `[rows, fields]`**, so it needs `const [rows] = ...`.
3. **SQL injection**: `${req.params.id}` is pasted into the SQL. Use `?`.
4. **Missing `return`**: after the 404, the code continues and sends a second response.
5. **`SELECT *` leaks `password_hash`**: select only safe columns.

```js
app.get("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid id" });

  const [rows] = await pool.query(
    "SELECT id, name, email, role, created_at FROM users WHERE id = ?", [id]
  );
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});
```

</details>

### Exercise 5: count requests (closures)

Write `createCounter()` that returns `{ middleware, counts }`. The middleware counts requests per `METHOD path`, and `GET /stats` returns the counts.

<details markdown="1">
<summary>Solution</summary>

```js
function createCounter() {
  const counts = {};                          // remembered by the closure
  const middleware = (req, res, next) => {
    const key = `${req.method} ${req.path}`;
    counts[key] = (counts[key] ?? 0) + 1;
    next();
  };
  return { middleware, counts };
}

const counter = createCounter();
app.use(counter.middleware);
app.get("/stats", (req, res) => res.json(counter.counts));
// {"GET /api/calc/add":4,"GET /welcome":2,"GET /stats":1}
```

</details>

### Exercise 6: "yourself or admin"

Users may update their own profile (`PATCH /api/users/:id`), and admins may update anyone's. Write the middleware. Assume `requireAuth` already set `req.user`.

<details markdown="1">
<summary>Solution</summary>

```js
export function requireSelfOrAdmin(req, res, next) {
  const isSelf = String(req.user.id) === String(req.params.id);   // params are strings
  if (isSelf || req.user.role === "admin") return next();
  res.status(403).json({ error: "You can only edit your own profile" });
}

router.patch("/:id", requireAuth, requireSelfOrAdmin, updateUser);
```

</details>

### Exercise 7: remember the last visit (cookies)

`GET /welcome` should say "Welcome, first-time visitor!" the first time, and "Welcome back! Your last visit was …" after that.

<details markdown="1">
<summary>Solution</summary>

```js
app.use(cookieParser());

app.get("/welcome", (req, res) => {
  const last = req.cookies.lastVisit;
  res.cookie("lastVisit", new Date().toISOString(), {
    httpOnly: true, sameSite: "lax", maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.send(last ? `Welcome back! Your last visit was ${last}` : "Welcome, first-time visitor!");
});
```

</details>

### Exercise 8: place an order in a transaction

Write `createOrder(customerId, items)`, where `items` looks like `[{ productId, quantity }]`. Insert the order and all its items with the current product price. If anything fails, nothing should be saved.

<details markdown="1">
<summary>Solution</summary>

```js
export async function createOrder(customerId, items) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [order] = await conn.query("INSERT INTO orders (customer_id) VALUES (?)", [customerId]);

    for (const { productId, quantity } of items) {
      const [[product]] = await conn.query("SELECT price FROM products WHERE id = ?", [productId]);
      if (!product) throw new AppError(`Product ${productId} not found`, 400);
      await conn.query(
        "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)",
        [order.insertId, productId, quantity, product.price]
      );
    }

    await conn.commit();
    return order.insertId;
  } catch (err) {
    await conn.rollback();              // the order row is removed too
    throw err;
  } finally {
    conn.release();
  }
}
```

</details>

### Exercise 9: explain it

What happens when an async route handler throws an error in Express 4, and what happens in Express 5?

<details markdown="1">
<summary>Solution</summary>

In **Express 4**, the rejected promise isn't caught. The request hangs, and Node logs an `unhandledRejection` warning (or crashes, depending on the Node version). You need try/catch + `next(err)` or an `asyncHandler` wrapper.

In **Express 5**, the router catches rejected promises automatically and calls `next(err)`, so your error-handling middleware responds.

</details>

### Exercise 10: a paginate helper with tests

Write `paginate(query)` that reads `page` and `limit` from a query object and returns `{ page, limit, offset }`: page defaults to 1, limit defaults to 10, limit is capped at 100, and bad values fall back to the defaults. Then write Jest tests for it.

<details markdown="1">
<summary>Solution</summary>

```js
// src/utils/paginate.js
export function paginate({ page, limit } = {}) {
  const p = Number.parseInt(page, 10);
  const l = Number.parseInt(limit, 10);
  const safePage = Number.isInteger(p) && p > 0 ? p : 1;
  const safeLimit = Number.isInteger(l) && l > 0 ? Math.min(l, 100) : 10;
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}
```

```js
// tests/paginate.test.js
import { paginate } from "../src/utils/paginate.js";

test("defaults", () => expect(paginate({})).toEqual({ page: 1, limit: 10, offset: 0 }));
test("page 3 of 20", () => expect(paginate({ page: "3", limit: "20" })).toEqual({ page: 3, limit: 20, offset: 40 }));
test("caps the limit", () => expect(paginate({ limit: "5000" }).limit).toBe(100));
test("bad values fall back", () => expect(paginate({ page: "-2", limit: "abc" })).toEqual({ page: 1, limit: 10, offset: 0 }));
```

(Jest with ES Modules needs `node --experimental-vm-modules node_modules/jest/bin/jest.js`, or use Vitest, which supports ESM out of the box.)

</details>

### Exercise 11: a tiny rate limiter by hand

Without any package, write `limit(max, windowMs)` middleware that allows `max` requests per IP per window and returns **429** with a `Retry-After` header after that.

<details markdown="1">
<summary>Solution</summary>

```js
function limit(max, windowMs) {
  const hits = new Map();                                  // ip → { count, resetAt }
  return (req, res, next) => {
    const now = Date.now();
    const entry = hits.get(req.ip);
    if (!entry || entry.resetAt <= now) {
      hits.set(req.ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= max) {
      res.set("Retry-After", Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ error: "Too many requests" });
    }
    entry.count++;
    next();
  };
}

app.use("/api/auth", limit(5, 60_000));
```

This works for one server. With several servers each would count separately, which is why real apps use `express-rate-limit` with a Redis store. (A real version should also delete old entries so the Map doesn't grow forever.)

</details>

### Exercise 12: build without looking

Build a **Bookmarks API** from an empty folder **without looking at this guide**: users can register and log in, then create, list, update and delete bookmarks (`url`, `title`, `tags`). Each user sees only their own. Get stuck, look up just that one thing, and continue.

When you can do this, you're genuinely confident.

## SQL

The playground below already contains this small shop database (customers, products, orders, order_items):

```sql
CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50), city VARCHAR(50));
CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), category VARCHAR(50), price DECIMAL(10,2));
CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT REFERENCES customers(id), created_at DATE);
CREATE TABLE order_items (order_id INT REFERENCES orders(id), product_id INT REFERENCES products(id),
                          quantity INT, unit_price DECIMAL(10,2), PRIMARY KEY (order_id, product_id));

INSERT INTO customers VALUES (1,'Asha','Mumbai'),(2,'Ravi','Delhi'),(3,'Meera','Pune'),(4,'John','Mumbai');
INSERT INTO products VALUES (1,'Pen','Stationery',20),(2,'Notebook','Stationery',60),
  (3,'Backpack','Bags',1200),(4,'Water Bottle','Kitchen',350),(5,'Lunch Box','Kitchen',450);
INSERT INTO orders VALUES (1,1,'2026-01-05'),(2,1,'2026-02-10'),(3,2,'2026-02-11'),(4,3,'2026-03-01');
INSERT INTO order_items VALUES (1,1,10,20),(1,2,2,60),(2,3,1,1200),(3,2,5,60),(3,4,1,350),
  (4,1,3,20),(4,4,2,350);
```

To practise on MySQL, run the same script after `CREATE DATABASE shop_practice; USE shop_practice;`.

[[demo:sql:shop]]

Write a query for each question in the playground, then compare with the solution and the expected result.

**Q1.** Products under 100, cheapest first.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT name, price FROM products WHERE price < 100 ORDER BY price ASC;
-- Pen 20 | Notebook 60
```

</details>

**Q2.** Customers who live in Mumbai.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT name FROM customers WHERE city = 'Mumbai';
-- Asha | John
```

</details>

**Q3.** How many products are in each category?

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT category, COUNT(*) AS products FROM products GROUP BY category ORDER BY category;
-- Bags 1 | Kitchen 2 | Stationery 2
```

</details>

**Q4.** Every order with the customer's name and the date.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT o.id, c.name, o.created_at
FROM orders o
JOIN customers c ON c.id = o.customer_id
ORDER BY o.id;
-- 1 Asha 2026-01-05 | 2 Asha 2026-02-10 | 3 Ravi 2026-02-11 | 4 Meera 2026-03-01
```

</details>

**Q5.** The total value of each order.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT order_id, SUM(quantity * unit_price) AS total
FROM order_items GROUP BY order_id ORDER BY order_id;
-- 1: 320 | 2: 1200 | 3: 650 | 4: 760
```

</details>

**Q6.** Customers who have never ordered.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;
-- John
```

</details>

**Q7.** Products that have never been ordered.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT p.name FROM products p
WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.id);
-- Lunch Box
```

</details>

**Q8.** Total spent by each customer, highest first, including customers who spent 0.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT c.name, COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS spent
FROM customers c
LEFT JOIN orders o       ON o.customer_id = c.id
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY c.id, c.name
ORDER BY spent DESC;
-- Asha 1520 | Meera 760 | Ravi 650 | John 0
```

</details>

**Q9.** The best-selling product by units sold.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT p.name, SUM(oi.quantity) AS units
FROM order_items oi JOIN products p ON p.id = oi.product_id
GROUP BY p.id, p.name
ORDER BY units DESC
LIMIT 1;
-- Pen 13
```

</details>

**Q10.** Customers who spent more than 500 in total.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT c.name, SUM(oi.quantity * oi.unit_price) AS spent
FROM customers c
JOIN orders o       ON o.customer_id = c.id
JOIN order_items oi ON oi.order_id = o.id
GROUP BY c.id, c.name
HAVING SUM(oi.quantity * oi.unit_price) > 500
ORDER BY spent DESC;
-- Asha 1520 | Meera 760 | Ravi 650
```

</details>

**Q11.** Revenue per month.

<details markdown="1">
<summary>Solution</summary>

```sql
-- SQLite (this playground):
SELECT strftime('%Y-%m', o.created_at) AS month, SUM(oi.quantity * oi.unit_price) AS revenue
FROM orders o JOIN order_items oi ON oi.order_id = o.id
GROUP BY month ORDER BY month;

-- MySQL:      DATE_FORMAT(o.created_at, '%Y-%m')
-- PostgreSQL: TO_CHAR(o.created_at, 'YYYY-MM')
-- 2026-01 320 | 2026-02 1850 | 2026-03 760
```

</details>

**Q12.** Each customer's most recent order.

<details markdown="1">
<summary>Solution</summary>

```sql
WITH ranked AS (
  SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn
  FROM orders o
)
SELECT c.name, r.id AS order_id, r.created_at
FROM ranked r JOIN customers c ON c.id = r.customer_id
WHERE r.rn = 1
ORDER BY c.name;
-- Asha 2 2026-02-10 | Meera 4 2026-03-01 | Ravi 3 2026-02-11
```

</details>

**Q13.** Rank products by revenue.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT p.name,
       SUM(oi.quantity * oi.unit_price) AS revenue,
       RANK() OVER (ORDER BY SUM(oi.quantity * oi.unit_price) DESC) AS rnk
FROM products p JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name;
-- Backpack 1200 #1 | Water Bottle 1050 #2 | Notebook 420 #3 | Pen 260 #4
```

</details>

**Q14.** Raise the price of every Kitchen product by 10%.

<details markdown="1">
<summary>Solution</summary>

```sql
UPDATE products SET price = price * 1.10 WHERE category = 'Kitchen';
SELECT name, price FROM products WHERE category = 'Kitchen';
-- MySQL with DECIMAL(10,2): Water Bottle 385.00 | Lunch Box 495.00
```

In MySQL or PostgreSQL with `DECIMAL(10,2)` you get exactly `385.00`. SQLite (this playground) stores it as a floating-point number, so you'll see `385.00000000000006`. That tiny error is exactly why **money must be DECIMAL** in a real database.

</details>

**Q15.** Orders that contain more than one different product.

<details markdown="1">
<summary>Solution</summary>

```sql
SELECT order_id, COUNT(*) AS products
FROM order_items GROUP BY order_id HAVING COUNT(*) > 1;
-- orders 1, 3 and 4 (2 products each)
```

</details>

:::remember
- Try for 10 minutes before opening a solution.
- Redo the exercises you struggled with a few days later, from scratch.
- When the Bookmarks API (exercise 12) feels easy, you're ready for the interview station.
:::
