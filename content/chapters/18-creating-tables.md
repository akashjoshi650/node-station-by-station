# Creating Tables and Changing Data

:::learn
- Installing a real database (MySQL or PostgreSQL), or using SQLite with zero setup
- `CREATE TABLE` with data types and constraints that protect your data
- Adding, changing and removing rows: INSERT, UPDATE, DELETE
- Changing a table later with ALTER TABLE
- The main differences between MySQL, PostgreSQL and SQLite
:::

## Getting a database on your computer

You can do everything in this station in the playground below. When you want a real one:

| Option | How | Good for |
|---|---|---|
| **SQLite** | Nothing to install: one file. `npm install better-sqlite3` | Learning, small apps, tests |
| **MySQL** | MySQL Installer (Windows), `brew install mysql` (Mac), or Docker | Very common in jobs, hosting, PHP/Node shops |
| **PostgreSQL** | postgresql.org installer, `brew install postgresql`, or Docker | Modern startups, advanced features |
| **Cloud** | Free tiers: Neon or Supabase (Postgres), Aiven (MySQL) | No local install, ready for deployment |

With Docker (station 30) one line starts each:

```bash
docker run --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 -d postgres:17
docker run --name mysql -e MYSQL_ROOT_PASSWORD=secret -p 3306:3306 -d mysql:8.4
```

A GUI makes life easier: **TablePlus**, **DBeaver** (free), **MySQL Workbench**, **pgAdmin**, or the VS Code "SQLTools" extension.

## CREATE DATABASE

```sql
CREATE DATABASE notes_app;   -- MySQL & PostgreSQL
USE notes_app;               -- MySQL: switch to it   (psql: \c notes_app)
```

## CREATE TABLE

```sql
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,   -- SQLite style (see the table below)
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  age           INTEGER CHECK (age >= 13),
  role          VARCHAR(20) NOT NULL DEFAULT 'user',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

Each line is `column_name  TYPE  constraints`.

### Common data types

| Kind | MySQL | PostgreSQL | Use for |
|---|---|---|---|
| Whole number | `INT`, `BIGINT` | `INTEGER`, `BIGINT` | ids, counts, ages |
| Exact decimal | `DECIMAL(10,2)` | `NUMERIC(10,2)` | **money** (never FLOAT for money) |
| Short text | `VARCHAR(255)` | `VARCHAR(255)` or `TEXT` | names, emails |
| Long text | `TEXT` | `TEXT` | note bodies, descriptions |
| True/false | `BOOLEAN` (stored as 0/1) | `BOOLEAN` | flags like `pinned` |
| Date & time | `DATETIME`, `TIMESTAMP` | `TIMESTAMPTZ` | created_at, deadlines |
| JSON | `JSON` | `JSONB` | flexible extra data |

### Constraints: rules the database enforces

| Constraint | Means |
|---|---|
| `PRIMARY KEY` | Unique id for each row, never NULL |
| `NOT NULL` | A value is required |
| `UNIQUE` | No two rows can share this value (e.g. email) |
| `DEFAULT x` | Use x when no value is given |
| `CHECK (condition)` | Reject rows that break the rule |
| `REFERENCES other(id)` | Must match a row in another table (a **foreign key**) |

:::key Constraints are your last line of defence
Your Zod validation can have a bug; a script can skip your API. Constraints in the database **always** apply. Two users signing up with the same email at the same millisecond? `UNIQUE` stops the second one.
:::

### Auto-increment ids in each database

```sql
-- MySQL
id INT AUTO_INCREMENT PRIMARY KEY

-- PostgreSQL (modern)
id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY      -- or the older: id SERIAL PRIMARY KEY

-- SQLite
id INTEGER PRIMARY KEY AUTOINCREMENT
```

## Foreign keys: linking tables

```sql
CREATE TABLE notes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  body        TEXT,
  pinned      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

`user_id REFERENCES users(id)` means every note **must** belong to a real user. `ON DELETE CASCADE` means deleting a user deletes their notes too. Other options: `ON DELETE SET NULL` (keep the row, clear the link) or the default `RESTRICT` (refuse to delete the user while notes exist).

## INSERT: adding rows

```sql
INSERT INTO users (name, email, age) VALUES ('Asha', 'asha@example.com', 24);

-- several rows at once
INSERT INTO users (name, email, age) VALUES
  ('Ravi', 'ravi@example.com', 31),
  ('Meera', 'meera@example.com', 27);
```

Columns you leave out get their `DEFAULT` (or NULL). The `id` is filled in automatically.

Get the new row back:

```sql
-- PostgreSQL and SQLite: RETURNING
INSERT INTO users (name, email) VALUES ('Kabir', 'kabir@example.com') RETURNING id, created_at;
-- MySQL: read result.insertId in Node (station 22)
```

## UPDATE: changing rows

```sql
UPDATE users SET city = 'Pune' WHERE id = 3;
UPDATE users SET age = age + 1, city = 'Goa' WHERE email = 'ravi@example.com';
UPDATE products SET price = price * 0.9 WHERE category = 'Books';   -- 10% off all books
```

:::warn Never forget the WHERE
`UPDATE users SET role = 'admin';` makes **every** user an admin. `DELETE FROM notes;` deletes **every** note. Write the `WHERE` first, and test it with a `SELECT` before turning it into an `UPDATE` or `DELETE`.
:::

## DELETE: removing rows

```sql
DELETE FROM notes WHERE id = 42;
DELETE FROM notes WHERE created_at < '2025-01-01';
```

Many apps use **soft delete** instead: add `deleted_at TIMESTAMP NULL` and set it, rather than really deleting. Then the data can be restored, and queries add `WHERE deleted_at IS NULL`.

## Practise: build and change tables

The playground below starts **empty**. Run the samples in order: create a table, insert rows, update, delete. Try breaking the constraints and read the errors.

[[demo:sql:ddl]]

## ALTER TABLE: changing structure later

```sql
ALTER TABLE users ADD COLUMN phone VARCHAR(20);
ALTER TABLE users RENAME COLUMN phone TO mobile;
ALTER TABLE users DROP COLUMN mobile;
ALTER TABLE notes ADD CONSTRAINT title_not_blank CHECK (LENGTH(title) > 0);   -- MySQL 8 / Postgres

-- changing a column's type differs per database:
ALTER TABLE users MODIFY COLUMN name VARCHAR(150) NOT NULL;   -- MySQL
ALTER TABLE users ALTER COLUMN name TYPE VARCHAR(150);        -- PostgreSQL
```

`DROP TABLE notes;` deletes the whole table and its data. `TRUNCATE TABLE notes;` empties it but keeps the structure.

:::tip Migrations
In a team, every structure change is saved as a numbered file (`003_add_phone_to_users.sql`) and run in order on every computer and server. That's called a **migration**. Prisma (station 23) and Knex create and run them for you.
:::

## MySQL vs PostgreSQL vs SQLite

| | MySQL | PostgreSQL | SQLite |
|---|---|---|---|
| Runs as | A server | A server | A file inside your app |
| Auto id | `AUTO_INCREMENT` | `GENERATED ... AS IDENTITY` / `SERIAL` | `INTEGER PRIMARY KEY` |
| Placeholders in Node | `?` | `$1, $2` | `?` |
| `RETURNING` | No | Yes | Yes |
| Case-insensitive search | `LIKE` usually is | `ILIKE` | `LIKE` (ASCII) |
| Strengths | Everywhere, simple, fast reads | Strict, powerful (JSONB, arrays, full-text) | Zero setup, embedded |

90% of what you write is the same in all three.

:::try Try it yourself
In the empty playground:
1. Create `books` with id, title (required), author (required), price (decimal, must be ≥ 0), published_year, in_stock (default true).
2. Insert 5 books in one statement.
3. Raise the price of one author's books by 10%.
4. Try inserting a book with a negative price and read the error.
5. Add a `genre` column, fill it for two books, then delete books older than 1950.
:::

:::quiz
Q: Which type should store prices?
- FLOAT
- *DECIMAL(10,2) / NUMERIC(10,2)
- VARCHAR
> Floating point can't store most decimals exactly; money needs exact decimals.

Q: What does user_id INTEGER REFERENCES users(id) guarantee?
- user_id is unique
- *Every value must match an existing user's id
- user_id is auto-generated
> That's a foreign key.

Q: What happens with UPDATE users SET role = 'admin'; (no WHERE)?
- Nothing
- An error
- *Every user becomes an admin
> Always write the WHERE first.

Q: Two signups use the same email at the same moment. What stops the duplicate?
- Zod validation
- *A UNIQUE constraint on the email column
> Only the database can guarantee uniqueness under concurrency.
:::

:::remember
- `CREATE TABLE name (column TYPE constraints, ...)`. Use DECIMAL for money, TIMESTAMP for dates.
- Constraints (PRIMARY KEY, NOT NULL, UNIQUE, DEFAULT, CHECK, REFERENCES) protect data even when code has bugs.
- `INSERT INTO t (cols) VALUES (...)`, `UPDATE t SET ... WHERE ...`, `DELETE FROM t WHERE ...`.
- Never run UPDATE/DELETE without WHERE; test the WHERE with SELECT first.
- `ALTER TABLE` changes structure; teams save those changes as migrations.
:::
