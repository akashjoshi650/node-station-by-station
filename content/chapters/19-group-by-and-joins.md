# GROUP BY and JOINs

:::learn
- Aggregate functions: COUNT, SUM, AVG, MIN, MAX
- GROUP BY to get one result per group, and HAVING to filter groups
- Why data is split across tables, and how JOINs put it back together
- INNER, LEFT, RIGHT and self joins, explained with pictures
- Many-to-many relationships with a join table
:::

## Aggregates: one answer from many rows

```sql
SELECT COUNT(*) FROM users;                        -- how many users
SELECT COUNT(city) FROM users;                     -- how many have a city (ignores NULL)
SELECT SUM(stock) FROM products;                   -- total items in stock
SELECT AVG(price) FROM products;                   -- average price
SELECT MIN(price), MAX(price) FROM products;       -- cheapest and most expensive
SELECT ROUND(AVG(age), 1) AS avg_age FROM users;
```

## GROUP BY: one result per group

"How many users in **each** city?"

```sql
SELECT city, COUNT(*) AS users
FROM users
GROUP BY city
ORDER BY users DESC;
```

| city | users |
|---|---|
| Delhi | 3 |
| Mumbai | 2 |
| Pune | 2 |

:::analogy Sorting laundry into baskets
GROUP BY puts rows into baskets that share a value (one basket per city). Then aggregate functions answer a question **per basket**: how many items, the total weight, the heaviest one. You get one row per basket.
:::

```sql
-- average price and number of products in each category
SELECT category, COUNT(*) AS products, ROUND(AVG(price), 2) AS avg_price
FROM products
GROUP BY category;
```

:::warn The GROUP BY rule
Every column in `SELECT` must either be **in the GROUP BY** or **inside an aggregate**. `SELECT city, name, COUNT(*) ... GROUP BY city` is an error in PostgreSQL (which name? there are 3 in Delhi), and gives a random name in old MySQL modes.
:::

## HAVING: filtering groups

`WHERE` filters **rows before** grouping. `HAVING` filters **groups after** grouping.

```sql
-- cities with at least 2 users aged over 20
SELECT city, COUNT(*) AS users
FROM users
WHERE age > 20                 -- 1. throw away rows first
GROUP BY city                  -- 2. make baskets
HAVING COUNT(*) >= 2           -- 3. throw away small baskets
ORDER BY users DESC;
```

## Why split data into tables?

Imagine putting everything in one table:

| note_id | title | user_name | user_email |
|---|---|---|---|
| 1 | Learn SQL | Asha | asha@example.com |
| 2 | Buy milk | Asha | asha@example.com |
| 3 | Gym | Ravi | ravi@example.com |

If Asha changes her email, you must update **every** note row, and if you miss one, the data disagrees with itself. So we store users once in `users`, and each note just keeps `user_id`. A **JOIN** combines them back when we read.

[[fig:joins|INNER JOIN keeps only matches; LEFT JOIN keeps every row from the left table and fills missing matches with NULL.]]

## INNER JOIN: only matching rows

```sql
SELECT notes.title, users.name
FROM notes
INNER JOIN users ON users.id = notes.user_id;
```

Use **table aliases** to keep it short:

```sql
SELECT n.title, u.name, u.email
FROM notes AS n
JOIN users AS u ON u.id = n.user_id        -- JOIN means INNER JOIN
WHERE u.city = 'Delhi'
ORDER BY n.created_at DESC;
```

The `ON` part says **how** the rows match: the note's `user_id` equals the user's `id`.

## LEFT JOIN: keep everything from the left

"Show **every** user and how many notes they have, including users with **zero** notes."

```sql
SELECT u.name, COUNT(n.id) AS note_count
FROM users AS u
LEFT JOIN notes AS n ON n.user_id = u.id
GROUP BY u.id, u.name
ORDER BY note_count DESC;
```

With `INNER JOIN`, users without notes would disappear. With `LEFT JOIN` they stay, with `NULL` in the notes columns, and `COUNT(n.id)` counts 0 for them.

:::tip COUNT(*) vs COUNT(column) after a LEFT JOIN
`COUNT(*)` counts rows, so a user with no notes still counts as **1**. `COUNT(n.id)` ignores NULLs, so it correctly counts **0**.
:::

Find rows with **no** match (a classic interview question):

```sql
-- users who never wrote a note
SELECT u.name
FROM users u
LEFT JOIN notes n ON n.user_id = u.id
WHERE n.id IS NULL;
```

## The other joins

| Join | Keeps |
|---|---|
| `INNER JOIN` | Only rows that match on both sides |
| `LEFT JOIN` | All rows from the left table + matches (NULL where none) |
| `RIGHT JOIN` | All rows from the right table + matches (just a LEFT JOIN flipped; rarely used) |
| `FULL OUTER JOIN` | All rows from both sides (PostgreSQL; MySQL doesn't have it) |
| `CROSS JOIN` | Every row with every row (a "multiplication table"; rarely what you want) |

### Self join: a table joined to itself

```sql
-- employees and their managers, from one table
SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;
```

## Many-to-many: a join table

A note can have many tags; a tag belongs to many notes. Neither table can hold "the" other id, so we add a **join table** (also called a junction or pivot table):

```sql
CREATE TABLE tags (
  id   INTEGER PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE note_tags (
  note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag_id  INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)          -- the same tag can't be added twice to a note
);
```

```sql
-- every note with its tags
SELECT n.title, t.name AS tag
FROM notes n
JOIN note_tags nt ON nt.note_id = n.id
JOIN tags t       ON t.id = nt.tag_id
ORDER BY n.title;

-- how many notes per tag
SELECT t.name, COUNT(*) AS notes
FROM tags t
JOIN note_tags nt ON nt.tag_id = t.id
GROUP BY t.id, t.name
ORDER BY notes DESC;
```

## Practise

This playground has `users`, `notes`, `tags`, `note_tags`, `products`, `orders` and `order_items`. Try the samples, then the exercises below.

[[demo:sql:joins]]

:::try Try it yourself
1. Count the products in each category, most first.
2. Show each note's title with its author's name.
3. Show every user and their number of notes, including users with 0.
4. List users who have never placed an order.
5. For each order, show the order id, the customer's name and the total (`SUM(quantity * unit_price)` from order_items).
6. Show categories whose average price is above 1000.
:::

:::quiz
Q: WHERE vs HAVING?
- They're the same
- *WHERE filters rows before grouping; HAVING filters groups after
> Use HAVING for conditions on aggregates like COUNT(*).

Q: You want every user, even those without notes. Which join?
- INNER JOIN
- *users LEFT JOIN notes
- CROSS JOIN
> LEFT JOIN keeps every row from the left table.

Q: After that LEFT JOIN, which counts 0 for users without notes?
- COUNT(*)
- *COUNT(n.id)
> COUNT(column) ignores NULLs.

Q: How do you model "notes have many tags, tags have many notes"?
- A tags column holding "a,b,c"
- *A join table note_tags(note_id, tag_id)
> Many-to-many always needs a join table.
:::

:::remember
- COUNT, SUM, AVG, MIN, MAX turn many rows into one value.
- `GROUP BY` gives one row per group; every selected column is grouped or aggregated.
- `WHERE` filters rows, `HAVING` filters groups.
- Store things once and link with ids; `JOIN ... ON a.id = b.a_id` puts them back together.
- INNER = matches only; LEFT = all of the left + matches; `LEFT JOIN ... WHERE right.id IS NULL` finds "has none".
- Many-to-many → a join table with two foreign keys.
:::
