# Testing APIs

:::learn
- Why tests save you time (and your job interviews)
- Unit tests vs integration tests, and what to test
- Jest (or Vitest) basics: describe, test, expect
- Testing real HTTP requests with supertest, without starting a server
- Test databases, mocking, coverage and running tests on GitHub
:::

## Why test?

Every time you change code, something else might break. Clicking through Postman after every change is slow and you'll forget a case. **Automated tests** check everything in seconds, every time.

:::analogy A pre-flight checklist
Pilots don't trust their memory: they run the same checklist before every flight. Tests are your checklist. Run them before every commit and every deploy.
:::

## Kinds of tests

| Type | Tests | Example | Speed |
|---|---|---|---|
| **Unit** | One function on its own | `slugify("Hello World")` returns `"hello-world"` | Milliseconds |
| **Integration** | Several parts together, through HTTP | `POST /api/notes` with a token creates a row and returns 201 | Fast |
| **End-to-end** | The whole app through a real browser | Playwright logs in and creates a note | Slow |

For APIs, **integration tests with supertest** give the most confidence per minute spent.

## Setup

```bash
npm install --save-dev jest supertest
```

```json
// package.json
"scripts": {
  "test": "jest",
  "test:watch": "jest --watch",
  "test:coverage": "jest --coverage"
}
```

(**Vitest** is a popular, faster alternative with the same `describe/test/expect` API: `npm i -D vitest` and run `npx vitest`.)

## Your first unit test

```js
// src/utils/slugify.js
module.exports = function slugify(text) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
};
```

```js
// tests/slugify.test.js
const slugify = require("../src/utils/slugify");

describe("slugify", () => {
  test("lowercases and joins words with hyphens", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  test("removes symbols and extra hyphens", () => {
    expect(slugify("  Node & Express!! ")).toBe("node-express");
  });

  test("returns an empty string for only symbols", () => {
    expect(slugify("!!!")).toBe("");
  });
});
```

```bash
npm test
```

### Common matchers

```js
expect(value).toBe(3);                      // exact (===)
expect(obj).toEqual({ id: 1, title: "A" }); // same contents
expect(obj).toMatchObject({ title: "A" });  // has at least these fields
expect(list).toHaveLength(2);
expect(list).toContainEqual({ id: 1 });
expect(text).toMatch(/error/i);
expect(fn).toThrow("message");
await expect(promise).rejects.toThrow();
expect(value).toBeDefined(); expect(value).toBeNull(); expect(n).toBeGreaterThan(0);
```

## Integration tests with supertest

This is why station 16 split `app.js` (builds the app) from `server.js` (listens): supertest takes the app and sends requests **directly**, with no real port.

```js
// tests/notes.test.js
const request = require("supertest");
const app = require("../src/app");

describe("GET /api/health", () => {
  test("returns ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(expect.objectContaining({ status: "ok" }));
  });
});

describe("Notes API", () => {
  let token;

  beforeAll(async () => {
    await request(app).post("/api/auth/register").send({ name: "Test", email: "t@test.com", password: "password123" });
    const res = await request(app).post("/api/auth/login").send({ email: "t@test.com", password: "password123" });
    token = res.body.token;
  });

  test("rejects requests without a token", async () => {
    const res = await request(app).get("/api/notes");
    expect(res.status).toBe(401);
  });

  test("creates a note", async () => {
    const res = await request(app)
      .post("/api/notes")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "First note", body: "hello" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: "First note", pinned: false });
    expect(res.body.id).toEqual(expect.any(Number));
  });

  test("validates the title", async () => {
    const res = await request(app)
      .post("/api/notes")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "" });

    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty("title");
  });

  test("returns 404 for a note that doesn't exist", async () => {
    const res = await request(app).get("/api/notes/999999").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
```

### What to test for each endpoint

- ✅ The **happy path** (correct input → correct status and body).
- ❌ **Validation**: missing, wrong type, too long.
- 🔒 **Auth**: no token → 401; wrong role → 403; someone else's resource → 404/403.
- 🔍 **Not found** → 404.
- ⚠️ **Conflicts**: duplicate email → 409.

## A test database

Tests must **never** touch your real data. Use a separate database:

```text
# .env.test
NODE_ENV=test
DATABASE_URL=postgres://postgres:secret@localhost:5432/notes_test
JWT_SECRET=test-secret-that-is-at-least-32-characters-long
```

```js
// jest.config.js
module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/tests/setupEnv.js"],     // loads .env.test
  globalSetup: "<rootDir>/tests/globalSetup.js",   // create tables once
};
```

```js
// tests/setupEnv.js
require("dotenv").config({ path: ".env.test" });
```

```js
// in each test file: start clean, and close the pool at the end
const pool = require("../src/config/db");
beforeEach(async () => { await pool.query("TRUNCATE notes, users RESTART IDENTITY CASCADE"); });  // Postgres
afterAll(async () => { await pool.end(); });
```

:::tip Tests must be independent
Each test should set up what it needs and not depend on another test running first. Then you can run one test alone, in any order, and trust the result.
:::

## Mocking: faking the slow or risky parts

Don't send real emails or charge real cards in tests. Replace the module with a fake:

```js
jest.mock("../src/services/email", () => ({ sendWelcome: jest.fn().mockResolvedValue(true) }));
const email = require("../src/services/email");

test("register sends a welcome email", async () => {
  await request(app).post("/api/auth/register").send({ name: "A", email: "a@test.com", password: "password123" });
  expect(email.sendWelcome).toHaveBeenCalledWith("a@test.com", "A");
});
```

## Coverage

```bash
npm run test:coverage
```

This shows which lines your tests ran. Aim for the important paths (auth, payments, validation) to be well covered; 100% everywhere isn't the goal.

## Run tests on every push (GitHub Actions)

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env: { POSTGRES_PASSWORD: secret, POSTGRES_DB: notes_test }
        ports: ["5432:5432"]
        options: --health-cmd pg_isready --health-interval 5s --health-retries 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm test
        env:
          DATABASE_URL: postgres://postgres:secret@localhost:5432/notes_test
          JWT_SECRET: ci-secret-that-is-at-least-32-characters-long
```

A green tick on every pull request is something recruiters and teammates notice.

:::try Try it yourself
1. Write unit tests for a `paginate(page, limit)` helper that returns `{ limit, offset }` and caps limit at 100.
2. Write supertest tests for your books or notes API: one happy path, one validation error, one 404 and one 401 per endpoint.
3. Set up a test database and truncate tables before each test.
4. Add the GitHub Actions workflow and get a green tick.
:::

:::quiz
Q: Why does supertest work without app.listen()?
- It starts a server on port 3000
- *It takes the exported app and sends requests to it directly
> Export the app from app.js; listen only in server.js.

Q: toBe vs toEqual?
- Same thing
- *toBe checks identity (===); toEqual compares contents of objects and arrays
> Use toEqual / toMatchObject for response bodies.

Q: Where should tests write data?
- The development database
- *A separate test database that's reset between tests
> Never let tests touch real data.

Q: Why mock the email service?
- *Emails are slow, cost money, and would go to real people
- It makes tests fail
> Mocks replace side effects with fakes you can inspect.
:::

:::remember
- Unit tests check one function; integration tests check endpoints through HTTP (the best value for APIs).
- Jest/Vitest: `describe`, `test`, `expect(x).toBe/toEqual/toMatchObject`, `beforeAll/beforeEach/afterAll`.
- supertest: `await request(app).post(url).set(header).send(body)` → check `res.status` and `res.body`.
- Test happy paths, validation, auth (401/403), not found and conflicts.
- Use a separate test database, mock side effects, and run tests in GitHub Actions.
:::
