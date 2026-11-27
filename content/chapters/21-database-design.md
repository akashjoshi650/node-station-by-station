# Database Design, Indexes and Transactions

:::learn
- How to design tables for a new app, step by step
- Relationships: one-to-one, one-to-many, many-to-many
- Normalization in plain words (and when to break the rules)
- Indexes: what makes queries fast, and how to check with EXPLAIN
- Transactions and ACID: all-or-nothing changes
:::

## Designing tables: a recipe

Let's design a **Notes app** where users write notes and tag them.

1. **List the nouns** in the app: user, note, tag.
2. **Each noun becomes a table**: `users`, `notes`, `tags`.
3. **List each noun's facts** (columns): a user has a name, email, password hash, role.
4. **Pick a primary key** for each: `id`.
5. **Find the relationships** and add foreign keys:
   - one user **has many** notes → `notes.user_id`
   - notes and tags are **many-to-many** → a `note_tags` join table
6. **Add constraints**: NOT NULL, UNIQUE email, CHECKs, ON DELETE rules.
7. **Add indexes** for the columns you search and join on.

[[fig:er-diagram|An ER (entity-relationship) diagram of the Notes app. The 1 and N labels mark the "one" and "many" side of each link.]]

## Relationship types

| Type | Example | How |
|---|---|---|
| **One-to-one** | user ↔ profile | `profiles.user_id` with `UNIQUE` |
| **One-to-many** | user → notes | `notes.user_id` foreign key (on the "many" side) |
| **Many-to-many** | notes ↔ tags | A join table `note_tags(note_id, tag_id)` |

:::tip The foreign key always goes on the "many" side
One user has many notes, so each **note** stores its `user_id`. Never put a list of note ids in the user row.
:::

## Normalization: store each fact once

**Normalization** is the set of rules for removing repeated data. In everyday words:

1. **One value per cell.** Not `tags = "work,urgent"`; use a join table. *(First Normal Form)*
2. **Every column describes the whole key.** In `order_items(order_id, product_id, quantity, product_name)`, `product_name` only depends on `product_id`, so it belongs in `products`. *(Second Normal Form)*
3. **No column depends on another non-key column.** If `users` has `city` and `city_pincode`, the pincode depends on the city, not the user; move cities to their own table if it matters. *(Third Normal Form)*

:::analogy An address book
If you wrote your friend's phone number in ten different places, changing it means finding all ten, and you'll miss one. Write it once, and point to it everywhere else. That's normalization.
:::

### When to denormalize

Sometimes you **copy** data on purpose:

- **Historical facts**: store `unit_price` in `order_items`. If the product's price changes tomorrow, old orders must keep the price the customer actually paid.
- **Speed**: a `notes_count` column on users avoids counting every time (but you must keep it in sync).

## A design checklist

- Every table has a primary key.
- Names are consistent: plural tables (`users`), `snake_case` columns, foreign keys as `thing_id`.
- `created_at` (and often `updated_at`) on every table.
- Money as `DECIMAL`, never `FLOAT`. Dates as proper date types, not text.
- NOT NULL wherever a value is required; UNIQUE where duplicates are wrong.
- Decide `ON DELETE` for every foreign key (CASCADE, SET NULL or RESTRICT).
- **Never** store plain passwords: store a bcrypt hash (station 25).
- Index the foreign keys and the columns you filter or sort on.

## Indexes: why some queries are fast

Without an index, `SELECT * FROM users WHERE email = 'asha@example.com'` makes the database read **every row** (a "full table scan"). With a million users, that's slow.

An **index** is a sorted lookup structure (usually a **B-tree**) that lets the database jump straight to matching rows.

:::analogy The index at the back of a book
To find "middleware" in a 600-page book, you don't read every page: you check the index, which says "page 214". A database index does the same for a column.
:::

```sql
CREATE INDEX idx_notes_user_id ON notes(user_id);
CREATE UNIQUE INDEX idx_users_email ON users(email);           -- also enforces uniqueness

-- a composite index for "my notes, newest first"
CREATE INDEX idx_notes_user_created ON notes(user_id, created_at DESC);
```

Primary keys and UNIQUE columns are indexed automatically. MySQL also indexes foreign keys automatically; **PostgreSQL doesn't**, so add them yourself.

### What to index

- Foreign keys (`user_id`) used in JOINs.
- Columns in `WHERE` filters that narrow results a lot (`email`, `status`).
- Columns you `ORDER BY` with LIMIT (`created_at`).

### The cost

Indexes **speed up reads** but **slow down writes** (every INSERT/UPDATE updates the index too) and use disk space. Don't index everything, and don't index columns with only a few values (like a true/false flag) on their own.

:::warn Things that stop an index being used
- `LIKE '%sql%'` (starts with a wildcard) can't use a normal index; `LIKE 'sql%'` can.
- Wrapping the column in a function: `WHERE LOWER(email) = ...` (unless you create an index on `LOWER(email)`).
- A composite index on `(user_id, created_at)` helps `WHERE user_id = 7`, but not `WHERE created_at > ...` alone: the **leftmost** column must be used.
:::

### EXPLAIN: ask the database how it will run a query

```sql
EXPLAIN SELECT * FROM notes WHERE user_id = 7 ORDER BY created_at DESC LIMIT 10;
-- PostgreSQL: EXPLAIN ANALYZE ... actually runs it and shows real timings
```

Look for **"Seq Scan" / "type: ALL"** (reading everything: bad for big tables) versus **"Index Scan" / "type: ref"** (using an index: good).

## Transactions: all or nothing

Transferring ₹500 from Asha to Ravi takes two updates:

```sql
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
```

If the server crashes between them, ₹500 vanishes. A **transaction** groups statements so they **all** succeed or **none** do:

```sql
BEGIN;                      -- START TRANSACTION in MySQL also works
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;                     -- make it permanent
-- or ROLLBACK;  to undo everything since BEGIN
```

Try it below: run the transfer, then try one that fails halfway and roll it back.

[[demo:sql:transactions]]

### ACID: the four promises

| Letter | Promise | Means |
|---|---|---|
| **A**tomicity | All or nothing | No half-finished transfers |
| **C**onsistency | Rules always hold | Constraints are never broken, even mid-way |
| **I**solation | Transactions don't trip over each other | Two transfers at once behave as if one ran after the other |
| **D**urability | Committed means saved | Survives a crash or power cut |

### Concurrency: two people, one seat

Two users booking the last seat at the same moment can both read "1 seat left". Fixes:

```sql
-- 1. Let the update itself check (simplest and best)
UPDATE events SET seats_left = seats_left - 1 WHERE id = 5 AND seats_left > 0;
-- then check "affected rows": 0 means sold out

-- 2. Lock the row while you decide (inside a transaction)
SELECT seats_left FROM events WHERE id = 5 FOR UPDATE;
```

:::try Try it yourself
Design the tables for a **library app**: members, books, authors (a book can have several authors), and loans (a member borrows a book on a date and returns it later).
1. Draw the relationships on paper.
2. Write the `CREATE TABLE` statements with keys, constraints and ON DELETE rules.
3. Decide which columns to index and why.
4. Write a transaction that creates a loan **and** reduces `copies_available`, refusing if it's 0.
:::

:::quiz
Q: One user has many orders. Where does the foreign key go?
- users.order_id
- *orders.user_id
> The foreign key lives on the "many" side.

Q: Why store unit_price in order_items when products already has price?
- It's a mistake
- *Prices change; an order must remember what the customer actually paid
> Deliberate denormalization for historical facts.

Q: What's the downside of adding many indexes?
- None
- *Writes get slower and they use space
> Index what you filter, join and sort on; not everything.

Q: What does a transaction guarantee?
- Faster queries
- *All its statements succeed together or none take effect
> That's atomicity: COMMIT or ROLLBACK.
:::

:::remember
- Design: nouns → tables, facts → columns, ids, relationships, constraints, indexes.
- One-to-many: foreign key on the many side. Many-to-many: a join table.
- Normalize (store each fact once); denormalize only on purpose (historical prices, counters).
- Indexes make reads fast and writes slower; index foreign keys and filter/sort columns; check with EXPLAIN.
- Transactions (BEGIN … COMMIT/ROLLBACK) are all-or-nothing; ACID = Atomic, Consistent, Isolated, Durable.
:::
