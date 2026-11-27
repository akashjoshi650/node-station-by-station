# SQL Level-Up

:::learn
- The real order SQL runs a query in (it's not the order you write it)
- NULL, and the functions that handle it
- Useful text, number and date functions, and CASE (if/else in SQL)
- Subqueries and CTEs (`WITH`) to break hard questions into steps
- Window functions: rankings, running totals, "top N per group"
- UNION, views and upserts
:::

## The order SQL really runs

You **write** a query in this order:

```sql
SELECT ... FROM ... JOIN ... WHERE ... GROUP BY ... HAVING ... ORDER BY ... LIMIT ...
```

The database **runs** it in this order:

| Step | Clause | Does |
|---|---|---|
| 1 | `FROM` / `JOIN` | Collects the rows from the tables |
| 2 | `WHERE` | Throws away rows |
| 3 | `GROUP BY` | Makes groups |
| 4 | `HAVING` | Throws away groups |
| 5 | `SELECT` | Picks and calculates the columns (aliases are created here) |
| 6 | `DISTINCT` | Removes duplicates |
| 7 | `ORDER BY` | Sorts |
| 8 | `LIMIT` / `OFFSET` | Cuts |

:::key This explains a common error
`SELECT price * 2 AS doubled FROM products WHERE doubled > 100;` fails because `WHERE` (step 2) runs **before** `SELECT` (step 5) creates `doubled`. But `ORDER BY doubled` works, because ORDER BY runs after SELECT.
:::

## NULL: "unknown"

`NULL` means **no value**, or **unknown**. Any comparison with an unknown is unknown, so it's never true:

```sql
SELECT NULL = NULL;     -- NULL (not true!)
SELECT 5 + NULL;        -- NULL
```

Tools to handle it:

```sql
WHERE city IS NULL                                  -- test for it
SELECT COALESCE(city, 'Unknown') FROM users;        -- first non-NULL value
SELECT NULLIF(stock, 0) FROM products;              -- turn 0 into NULL (avoids division by zero)
SELECT total / NULLIF(count, 0) ...
```

Aggregates **skip** NULLs: `AVG(age)` averages only the users who have an age.

## Functions you'll use often

```sql
-- text
SELECT UPPER(name), LOWER(email), LENGTH(name), TRIM('  hi  '),
       SUBSTR(name, 1, 3), REPLACE(email, '@', ' at ')
FROM users;

-- joining text: || in Postgres & SQLite, CONCAT() in MySQL (and Postgres)
SELECT name || ' <' || email || '>' AS contact FROM users;

-- numbers
SELECT ROUND(price * 1.18, 2), ABS(-5), price % 2 FROM products;

-- dates (each database has its own date functions)
SELECT CURRENT_DATE, CURRENT_TIMESTAMP;
-- MySQL:   DATE_SUB(NOW(), INTERVAL 7 DAY)   ·  YEAR(created_at)
-- Postgres: NOW() - INTERVAL '7 days'         ·  EXTRACT(YEAR FROM created_at)
-- SQLite:  datetime('now', '-7 days')         ·  strftime('%Y', created_at)
```

## CASE: if/else inside a query

```sql
SELECT name, price,
  CASE
    WHEN price < 500 THEN 'budget'
    WHEN price < 2000 THEN 'mid-range'
    ELSE 'premium'
  END AS price_band
FROM products;

-- count with conditions (a "pivot")
SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN pinned THEN 1 ELSE 0 END) AS pinned,
  SUM(CASE WHEN pinned THEN 0 ELSE 1 END) AS not_pinned
FROM notes;
```

## Subqueries: a query inside a query

```sql
-- products more expensive than the average
SELECT name, price FROM products
WHERE price > (SELECT AVG(price) FROM products);

-- users who have written at least one note
SELECT name FROM users
WHERE id IN (SELECT user_id FROM notes);

-- EXISTS: often faster for "has any"
SELECT u.name FROM users u
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
```

## CTEs: WITH, for readable steps

A **CTE** (Common Table Expression) gives a subquery a **name**, so you can build a hard query step by step, like variables:

```sql
WITH order_totals AS (
  SELECT o.id, o.user_id, SUM(oi.quantity * oi.unit_price) AS total
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  GROUP BY o.id, o.user_id
),
user_totals AS (
  SELECT user_id, SUM(total) AS spent, COUNT(*) AS orders
  FROM order_totals
  GROUP BY user_id
)
SELECT u.name, ut.orders, ut.spent
FROM user_totals ut
JOIN users u ON u.id = ut.user_id
ORDER BY ut.spent DESC;
```

## Window functions: calculations across rows, without grouping

`GROUP BY` squashes rows into one per group. A **window function** calculates over a group of rows but **keeps every row**. The magic word is `OVER (...)`.

```sql
-- rank products by price inside each category
SELECT name, category, price,
       RANK() OVER (PARTITION BY category ORDER BY price DESC) AS rank_in_category
FROM products;
```

- `PARTITION BY` = "separately for each…" (like GROUP BY, but rows aren't squashed).
- `ORDER BY` inside `OVER` = the order used for ranking or running totals.

| Function | Gives |
|---|---|
| `ROW_NUMBER()` | 1, 2, 3, 4 (always unique) |
| `RANK()` | 1, 2, 2, 4 (ties share, then skip) |
| `DENSE_RANK()` | 1, 2, 2, 3 (ties share, no skip) |
| `SUM(x) OVER (ORDER BY date)` | Running total |
| `AVG(x) OVER (PARTITION BY g)` | The group average on every row |
| `LAG(x)` / `LEAD(x)` | The previous / next row's value |

### "Top N per group": the famous interview question

```sql
-- the 2 most expensive products in each category
WITH ranked AS (
  SELECT name, category, price,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) AS rn
  FROM products
)
SELECT name, category, price FROM ranked WHERE rn <= 2;
```

```sql
-- running total of orders over time, and change from the previous order
SELECT id, created_at,
       SUM(1) OVER (ORDER BY created_at) AS orders_so_far,
       created_at - LAG(created_at) OVER (ORDER BY created_at) AS gap
FROM orders;
```

## UNION: stacking results

```sql
SELECT email FROM users
UNION                    -- removes duplicates (UNION ALL keeps them and is faster)
SELECT email FROM newsletter_subscribers;
```

Both queries must return the same number of columns, with compatible types.

## Views: saved queries

```sql
CREATE VIEW user_stats AS
SELECT u.id, u.name, COUNT(n.id) AS notes
FROM users u LEFT JOIN notes n ON n.user_id = u.id
GROUP BY u.id, u.name;

SELECT * FROM user_stats WHERE notes > 2;   -- use it like a table
```

## Upsert: insert, or update if it exists

```sql
-- PostgreSQL and SQLite
INSERT INTO settings (user_id, theme) VALUES (1, 'dark')
ON CONFLICT (user_id) DO UPDATE SET theme = excluded.theme;

-- MySQL
INSERT INTO settings (user_id, theme) VALUES (1, 'dark')
ON DUPLICATE KEY UPDATE theme = VALUES(theme);
```

## Practise

[[demo:sql:advanced]]

:::try Try it yourself
1. Label each user "teen" (< 20), "young" (20–29) or "adult" (30+) with CASE.
2. Show products priced above their **own category's** average (hint: a window `AVG ... OVER (PARTITION BY category)` in a CTE).
3. Find the most expensive product in each category with `ROW_NUMBER()`.
4. With a CTE, list each user's total amount spent on orders, highest first.
5. Show all users' cities, replacing NULL with 'Not set'.
:::

:::quiz
Q: Why does WHERE doubled > 100 fail when doubled is a SELECT alias?
- Aliases aren't allowed
- *WHERE runs before SELECT, so the alias doesn't exist yet
> SQL runs FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT.

Q: What does COALESCE(city, 'Unknown') return when city is NULL?
- NULL
- *'Unknown'
> COALESCE returns the first non-NULL argument.

Q: GROUP BY vs a window function?
- Same thing
- *GROUP BY squashes rows into one per group; a window function keeps every row
> Use windows for rankings, running totals and "top N per group".

Q: Ties at the top: which gives 1, 1, 2?
- ROW_NUMBER
- RANK
- *DENSE_RANK
> RANK gives 1, 1, 3; ROW_NUMBER gives 1, 2, 3.
:::

:::remember
- Execution order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.
- NULL is "unknown": use IS NULL, COALESCE, NULLIF. Aggregates skip NULLs.
- CASE WHEN … THEN … ELSE … END is if/else in SQL.
- Subqueries and CTEs (`WITH name AS (...)`) break hard questions into steps.
- Window functions (`OVER (PARTITION BY … ORDER BY …)`) rank and total without squashing rows.
- UNION stacks results; views save queries; upserts are ON CONFLICT / ON DUPLICATE KEY.
:::
