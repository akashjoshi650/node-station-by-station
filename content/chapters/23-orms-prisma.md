# ORMs: Prisma and Friends

:::learn
- What an ORM is, and when it helps (and when plain SQL is better)
- Prisma from scratch: schema, migrations, the client
- CRUD, filtering, pagination and relations with Prisma
- A quick look at Sequelize, Knex and Drizzle
:::

## What is an ORM?

An **ORM** (Object-Relational Mapper) lets you work with database rows as **JavaScript objects**, and writes the SQL for you.

```js
// Plain SQL (station 22)
const [rows] = await pool.query("SELECT * FROM notes WHERE user_id = ? ORDER BY created_at DESC LIMIT 10", [7]);

// With Prisma
const notes = await prisma.note.findMany({ where: { userId: 7 }, orderBy: { createdAt: "desc" }, take: 10 });
```

:::analogy An interpreter
Plain SQL is speaking the database's language yourself. An ORM is an interpreter: you speak JavaScript, it translates. Handy most of the time, but for a complicated, delicate conversation you might want to speak directly.
:::

| ORM / query builder | Pros | Cons |
|---|---|---|
| **Plain SQL** (mysql2, pg) | Full control, fastest, skills transfer everywhere | More code, you write migrations yourself |
| **Prisma** | Very readable, great TypeScript types and autocomplete, built-in migrations | Its own schema language; very complex SQL needs raw queries |
| **Drizzle** | SQL-like, lightweight, strongly typed | Newer, TypeScript-first |
| **Sequelize** | Mature, widely used in older projects | More verbose, weaker typing |
| **Knex** | A query builder: SQL-shaped JavaScript + migrations | Not a full ORM (no models) |

:::key Learn SQL first, then an ORM
Every ORM generates SQL. When something is slow or wrong, you'll read that SQL to fix it. That's why this guide taught SQL first.
:::

## Prisma: setup (Prisma 7)

:::warn Old tutorials look different
Prisma 7 (released November 2025) changed the setup: the database URL moved to a `prisma.config.ts` file, the client is generated into your own folder, and you connect through a **driver adapter**. If a tutorial puts `url = env("DATABASE_URL")` inside `schema.prisma` or imports from `@prisma/client`, it's written for Prisma 6. The query code (`findMany`, `create`…) is the same in both.
:::

Prisma 7 is built for TypeScript, so this station's Prisma files are `.ts`. You don't need to know TypeScript: the code is the same JavaScript, and `tsx` runs it directly.

```bash
npm install prisma tsx --save-dev
npm install @prisma/client @prisma/adapter-pg dotenv     # MySQL: @prisma/adapter-mariadb · SQLite: @prisma/adapter-better-sqlite3
npx prisma init --datasource-provider postgresql         # or mysql, sqlite
```

This creates `prisma/schema.prisma`, a `prisma.config.ts`, and adds `DATABASE_URL` to `.env`:

```text
DATABASE_URL="postgresql://postgres:secret@localhost:5432/notes_app"
# MySQL: mysql://root:secret@localhost:3306/notes_app
# SQLite: file:./dev.db
```

```ts
// prisma.config.ts — tells the Prisma CLI where things are
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
});
```

## The schema: describe your tables

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"      // the client is generated here
}

datasource db {
  provider = "postgresql"                    // the URL lives in prisma.config.ts now
}

model User {
  id           Int      @id @default(autoincrement())
  name         String   @db.VarChar(100)
  email        String   @unique
  passwordHash String   @map("password_hash")
  role         Role     @default(USER)
  notes        Note[]                                  // one user has many notes
  createdAt    DateTime @default(now()) @map("created_at")

  @@map("users")                                       // table name in the database
}

model Note {
  id        Int       @id @default(autoincrement())
  title     String    @db.VarChar(200)
  body      String    @default("")
  pinned    Boolean   @default(false)
  userId    Int       @map("user_id")
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  tags      Tag[]                                      // many-to-many (Prisma makes the join table)
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")

  @@index([userId, createdAt])
  @@map("notes")
}

model Tag {
  id    Int    @id @default(autoincrement())
  name  String @unique
  notes Note[]

  @@map("tags")
}

enum Role {
  USER
  ADMIN
}
```

- `@id`, `@unique`, `@default(...)` are the constraints you learned in SQL.
- `@relation(fields: [userId], references: [id])` is the foreign key.
- `@map` / `@@map` keep `snake_case` names in the database and `camelCase` in JavaScript.

## Migrations

```bash
npx prisma migrate dev --name init      # create SQL migration files and apply them (development)
npx prisma generate                     # (re)build the client in src/generated/prisma
npx prisma migrate deploy               # apply existing migrations (production / CI)
npx prisma studio                       # a web UI to browse and edit your data
```

`migrate dev` writes a real SQL file in `prisma/migrations/`. Commit it to Git so your teammates and server get the same tables. Add `src/generated/` to `.gitignore` and run `prisma generate` after installing.

## The client

```ts
// src/config/prisma.ts — create ONE client and reuse it
import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });
```

The **adapter** is the database driver (here `pg`, the one from station 22) that Prisma talks through.

## CRUD with Prisma

```ts
import { prisma } from "../config/prisma";

// CREATE
const note = await prisma.note.create({
  data: { title: "Learn Prisma", body: "It's readable", userId: 7 },
});

// READ many, with filter, search, sort and pagination
const notes = await prisma.note.findMany({
  where: {
    userId: 7,
    title: { contains: "sql", mode: "insensitive" },     // mode: Postgres only
  },
  orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  skip: (page - 1) * limit,
  take: limit,
  select: { id: true, title: true, pinned: true, createdAt: true },   // only these columns
});
const total = await prisma.note.count({ where: { userId: 7 } });

// READ one
const one = await prisma.note.findUnique({ where: { id: 42 } });
const mine = await prisma.note.findFirst({ where: { id: 42, userId: 7 } });   // ownership check

// UPDATE
const updated = await prisma.note.update({ where: { id: 42 }, data: { pinned: true } });

// DELETE
await prisma.note.delete({ where: { id: 42 } });

// Safe "update only if it's mine": returns { count }
const { count } = await prisma.note.updateMany({ where: { id: 42, userId: 7 }, data: { title: "New" } });
if (count === 0) throw new AppError("Note not found", 404);
```

:::warn update/delete throw when nothing matches
`prisma.note.update({ where: { id: 999 } })` throws an error with code **P2025** ("Record not found"). Catch it and return a 404, or use `updateMany`/`deleteMany` and check `count`.
:::

## Relations

```js
// a user with their 5 newest notes (a JOIN, written for you)
const user = await prisma.user.findUnique({
  where: { id: 7 },
  include: { notes: { orderBy: { createdAt: "desc" }, take: 5 } },
});

// notes with the author's name
const notes = await prisma.note.findMany({
  include: { user: { select: { name: true } } },
});

// count related rows
const users = await prisma.user.findMany({
  select: { id: true, name: true, _count: { select: { notes: true } } },
});

// create a note and connect or create tags in one go
await prisma.note.create({
  data: {
    title: "Tagged note",
    userId: 7,
    tags: { connectOrCreate: [{ where: { name: "sql" }, create: { name: "sql" } }] },
  },
});
```

## Transactions

```js
// several operations, all or nothing
await prisma.$transaction(async (tx) => {
  const from = await tx.account.update({ where: { id: 1 }, data: { balance: { decrement: 500 } } });
  if (from.balance < 0) throw new AppError("Not enough balance", 400);   // throwing rolls back
  await tx.account.update({ where: { id: 2 }, data: { balance: { increment: 500 } } });
});
```

## Raw SQL when you need it

```js
// tagged template: values are placeholders automatically (safe)
const rows = await prisma.$queryRaw`SELECT category, AVG(price) AS avg FROM products WHERE price > ${minPrice} GROUP BY category`;
```

:::warn Never use $queryRawUnsafe with user input
`$queryRawUnsafe("... " + input)` is string gluing, the same SQL injection hole as station 22.
:::

## Prisma error codes worth handling

| Code | Means | Respond |
|---|---|---|
| `P2002` | Unique constraint failed | 409 |
| `P2003` | Foreign key failed | 400 |
| `P2025` | Record not found | 404 |

## The others, in one glance

```js
// Sequelize
const Note = sequelize.define("Note", { title: DataTypes.STRING, pinned: DataTypes.BOOLEAN });
const notes = await Note.findAll({ where: { userId: 7 }, order: [["createdAt", "DESC"]], limit: 10 });

// Knex (query builder)
const notes = await knex("notes").where({ user_id: 7 }).orderBy("created_at", "desc").limit(10);

// Drizzle
const rows = await db.select().from(notes).where(eq(notes.userId, 7)).orderBy(desc(notes.createdAt)).limit(10);
```

:::try Try it yourself
1. Set up Prisma with SQLite (`file:./dev.db`, no database install needed; use `@prisma/adapter-better-sqlite3`, and change `@db.VarChar(...)` to plain `String` and drop `mode: "insensitive"`, which SQLite doesn't support) and the User/Note/Tag schema above.
2. Run `npx prisma migrate dev --name init`, then open `npx prisma studio` and add a user.
3. Rewrite your Notes model functions with Prisma: list (search + pagination), get, create, update, delete with ownership checks.
4. Add `GET /api/users/stats` returning each user's name and note count using `_count`.
:::

:::quiz
Q: What does an ORM do?
- Replaces the database
- *Lets you query with code objects and generates the SQL
> The database still runs SQL underneath.

Q: Which command applies migrations on the production server?
- npx prisma migrate dev
- *npx prisma migrate deploy
> migrate dev is for development: it can create new migrations and reset data.

Q: How do you load a user together with their notes?
- Two separate queries are required
- *findUnique({ where: { id }, include: { notes: true } })
> include loads relations.

Q: Which raw query is safe?
- $queryRawUnsafe("SELECT ... " + input)
- *prisma.$queryRaw`SELECT ... WHERE x = ${input}`
> The tagged template turns values into placeholders.
:::

:::remember
- ORMs map rows to objects and write SQL for you; learn SQL first so you can debug them.
- Prisma 7: `schema.prisma` + `prisma.config.ts` → `migrate dev` (local) / `migrate deploy` (production) → a client with a driver adapter → `prisma.model.method()`.
- `findMany({ where, orderBy, skip, take, select, include })`, `create`, `update`, `delete`, `count`.
- `$transaction` for all-or-nothing; `$queryRaw` tagged templates for safe raw SQL.
- Handle P2002 (duplicate), P2003 (foreign key), P2025 (not found).
:::
