# SQL from Zero

:::learn
- What a database is, and why apps don't just save data in files
- Tables, rows, columns and keys, explained with a spreadsheet
- Your first queries: SELECT, WHERE, ORDER BY, LIMIT
- Filters: AND/OR, LIKE, IN, BETWEEN, IS NULL
- A real SQL database running in this page, so you can practise right now
:::

## Why do we need a database?

Your REST API from station 14 stored notes in an array. Restart the server and they're gone. Even saving them to a JSON file breaks down fast: two users writing at once corrupt the file, and finding "all notes by user 7 from last week" means reading the whole file every time.

A **database** is a program built to store data **safely**, **find it fast**, and let **many users** read and write at once without breaking anything.

**SQL** (Structured Query Language, said "ess-queue-ell" or "sequel") is the language you use to talk to **relational databases**: MySQL, PostgreSQL, SQLite, SQL Server, Oracle. Learn it once, and it works almost the same everywhere.

:::analogy A database is a very strict spreadsheet
- A **table** is one sheet: `users`, `notes`, `orders`.
- A **column** is a heading with a fixed type: `email` is always text, `age` is always a number.
- A **row** is one record: one user, one note.
- A **primary key** is a column (usually `id`) whose value is unique for each row, like a roll number in a class.

Unlike a spreadsheet, the database **refuses** bad data: text in a number column, a duplicate email, a note for a user that doesn't exist.
:::

[[fig:table-anatomy|A table: columns have names and types, each row is one record, and the primary key identifies each row.]]

## The practice database

The playground below is a **real SQL database** (SQLite) running inside your browser. Nothing to install. It already has these tables:

- `users` (id, name, email, city, age, created_at)
- `notes` (id, user_id, title, pinned, created_at)
- `products` (id, name, category, price, stock)

Click a sample query or type your own and press **Run** (or Ctrl+Enter). You can't break anything: **Reset** brings the data back.

[[demo:sql:basics]]

## SELECT: reading data

```sql
SELECT * FROM users;                 -- every column, every row
SELECT name, email FROM users;       -- only some columns
SELECT name AS full_name FROM users; -- rename a column in the result
```

- `SELECT` lists the columns you want; `*` means "all of them".
- `FROM` names the table.
- `;` ends the statement. `--` starts a comment.
- SQL keywords aren't case-sensitive, but writing them in CAPITALS is the convention.

:::tip Avoid SELECT * in real apps
It's fine for exploring. In code, list the columns you need: it's faster, and adding a column later (like `password_hash`) won't accidentally send it to the client.
:::

## WHERE: filtering rows

```sql
SELECT * FROM users WHERE city = 'Delhi';
SELECT * FROM users WHERE age >= 25;
SELECT * FROM users WHERE city = 'Delhi' AND age < 30;
SELECT * FROM users WHERE city = 'Delhi' OR city = 'Mumbai';
SELECT * FROM users WHERE NOT city = 'Delhi';
```

| Operator | Meaning |
|---|---|
| `=` | equal (just one `=`, not `===`) |
| `<>` or `!=` | not equal |
| `<  >  <=  >=` | comparisons |
| `AND`, `OR`, `NOT` | combine conditions (use brackets to be clear) |

Text goes in **single quotes**: `'Delhi'`. Double quotes mean a column name in standard SQL.

```sql
-- brackets matter: young people in Delhi or Mumbai
SELECT * FROM users WHERE (city = 'Delhi' OR city = 'Mumbai') AND age < 30;
```

## Handy filters

```sql
-- IN: matches any value in a list
SELECT * FROM users WHERE city IN ('Delhi', 'Mumbai', 'Pune');

-- BETWEEN: a range, inclusive at both ends
SELECT * FROM products WHERE price BETWEEN 500 AND 2000;

-- LIKE: pattern matching. % = any characters, _ = exactly one character
SELECT * FROM users WHERE email LIKE '%@gmail.com';   -- ends with
SELECT * FROM users WHERE name LIKE 'A%';             -- starts with A
SELECT * FROM notes WHERE title LIKE '%sql%';         -- contains

-- NULL means "no value / unknown"
SELECT * FROM users WHERE city IS NULL;
SELECT * FROM users WHERE city IS NOT NULL;
```

:::warn NULL is not equal to anything, not even NULL
`WHERE city = NULL` returns **nothing**, always. Use `IS NULL` / `IS NOT NULL`. (Station 20 explains why.)
:::

## ORDER BY: sorting

```sql
SELECT * FROM products ORDER BY price;              -- cheapest first (ASC is the default)
SELECT * FROM products ORDER BY price DESC;         -- most expensive first
SELECT * FROM users ORDER BY city, age DESC;        -- by city, then oldest first within each city
```

## LIMIT and OFFSET: paging

```sql
SELECT * FROM products ORDER BY price DESC LIMIT 3;            -- top 3
SELECT * FROM notes ORDER BY created_at DESC LIMIT 10 OFFSET 20;   -- page 3 of 10 per page
```

`OFFSET = (page - 1) * limit`. That's exactly how your API's `?page=3&limit=10` becomes SQL.

:::key Always ORDER BY when you LIMIT
Without `ORDER BY`, the database can return rows in any order it likes, so "the first 10" can change between requests.
:::

## DISTINCT: unique values

```sql
SELECT DISTINCT city FROM users;          -- each city once
SELECT COUNT(DISTINCT city) FROM users;   -- how many different cities
```

## Calculated columns

```sql
SELECT name, price, price * 1.18 AS price_with_gst FROM products;
SELECT name, UPPER(name) AS shout, LENGTH(name) AS letters FROM users;
```

## Reading a query out loud

```sql
SELECT name, price
FROM products
WHERE category = 'Books' AND price < 1000
ORDER BY price DESC
LIMIT 5;
```

"From the **products** table, keep only **books under 1000**, sort them **most expensive first**, take the **first 5**, and show their **name and price**."

:::try Try it yourself (in the playground above)
1. Show every user from Pune, youngest first.
2. Show products in the 'Electronics' category that cost more than 1000.
3. Find users whose email ends in `@yahoo.com`.
4. Show the 3 cheapest products that are in stock (`stock > 0`).
5. List the different categories of products, alphabetically.
:::

:::quiz
Q: Which query finds users without a city?
- SELECT * FROM users WHERE city = NULL
- *SELECT * FROM users WHERE city IS NULL
- SELECT * FROM users WHERE city = ''
> Comparisons with NULL are never true; use IS NULL.

Q: What does LIKE 'A%' match?
- Exactly "A%"
- *Anything starting with A
- Anything containing A
> % stands for any number of characters.

Q: Page 4 with 10 items per page uses which OFFSET?
- 40
- *30
- 4
> OFFSET = (page − 1) × limit.

Q: Why use ORDER BY together with LIMIT?
- LIMIT needs it to work
- *Without it, which rows count as "first" isn't guaranteed
> Databases don't promise any row order unless you ask.
:::

:::remember
- Databases store data safely, find it fast and handle many users. SQL is the language for relational databases.
- Table = sheet, column = typed heading, row = record, primary key = unique id.
- `SELECT columns FROM table WHERE condition ORDER BY column LIMIT n OFFSET m`.
- Filters: `AND/OR/NOT`, `IN`, `BETWEEN`, `LIKE '%x%'`, `IS NULL`.
- Text in single quotes; `=` not `===`; always ORDER BY when you LIMIT.
:::
