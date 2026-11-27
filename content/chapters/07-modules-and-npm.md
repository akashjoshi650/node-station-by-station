# Modules and npm

:::learn
- How to split code into files (modules) and share between them
- CommonJS (`require`) vs ES Modules (`import`), and which to choose
- npm: installing packages, package.json, scripts, versions
- The files that belong in Git, and the ones that don't
:::

## Why split code into modules?

A real backend has thousands of lines. Putting them in one file would be like writing a whole book on one page. A **module** is simply **one file** that shares some of its contents with other files.

:::analogy Think of a kitchen's stations
The bakery station makes bread, the grill station makes kebabs. Each station has its own tools, and passes finished items to others. Each module does one job and **exports** what others need.
:::

## The two module systems

Node supports two styles. You'll see both in real projects.

### CommonJS (`require`): the classic style

```js
// math.js
function add(a, b) { return a + b; }
function multiply(a, b) { return a * b; }
module.exports = { add, multiply };        // share these

// app.js
const { add, multiply } = require("./math");   // "./" = a file of yours
const express = require("express");            // no "./" = a package from node_modules
console.log(add(2, 3));
```

### ES Modules (`import`): the modern standard

```js
// math.js
export function add(a, b) { return a + b; }
export default function multiply(a, b) { return a * b; }   // one "default" export per file

// app.js
import multiply, { add } from "./math.js";    // ⚠️ the .js extension is required in Node
import express from "express";
```

To use ES Modules in Node, add `"type": "module"` to your `package.json` (or name files `.mjs`).

| | CommonJS | ES Modules |
|---|---|---|
| Syntax | `require()` / `module.exports` | `import` / `export` |
| Turn on | Default in Node | `"type": "module"` in package.json |
| File extension in imports | Optional | Required (`./math.js`) |
| `__dirname` | Available | Use `import.meta.dirname` (Node 20.11+) |
| Top-level `await` | No | Yes |
| Used by | Lots of existing code and tutorials | New projects, browsers, frontend tools |

:::key Which one should I use?
For **new projects, ES Modules** is the modern standard and matches frontend code. This guide's examples use **CommonJS** in the early stations (it's what most Express tutorials and Stack Overflow answers show), then the capstone shows the structure that works with either. Pick one per project and stay consistent.
:::

## npm: the package manager

**npm** (Node Package Manager) downloads code other people have written (**packages**) so you don't reinvent everything. It's installed with Node.

### Starting a project

```bash
mkdir notes-api && cd notes-api
npm init -y          # creates package.json with default answers
```

### package.json: your project's ID card

```json
{
  "name": "notes-api",
  "version": "1.0.0",
  "type": "commonjs",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js",
    "test": "jest"
  },
  "dependencies": {
    "express": "^5.1.0",
    "mysql2": "^3.11.0"
  },
  "devDependencies": {
    "jest": "^29.7.0"
  }
}
```

| Field | Meaning |
|---|---|
| `scripts` | Shortcuts: `npm run dev`, `npm start`, `npm test` |
| `dependencies` | Packages your app needs to **run** |
| `devDependencies` | Packages only needed while **developing** (testing, linting) |

### Installing packages

```bash
npm install express              # add to dependencies (shortcut: npm i express)
npm install -D nodemon jest      # add to devDependencies (-D)
npm install                      # install everything listed in package.json
npm uninstall express            # remove
npm list --depth=0               # what's installed
npm outdated                     # what has newer versions
npx some-tool                    # run a package's command without installing it globally
```

### Versions: what `^5.1.0` means

Versions follow **MAJOR.MINOR.PATCH**:

- **PATCH** (5.1.**1**): bug fixes only.
- **MINOR** (5.**2**.0): new features, nothing broken.
- **MAJOR** (**6**.0.0): breaking changes; your code may need updates.

`^5.1.0` means "any 5.x.x from 5.1.0 up". `~5.1.0` means "any 5.1.x". An exact `5.1.0` means only that.

### node_modules and the lock file

- `npm install` downloads packages into a **`node_modules`** folder. It can be huge. **Never commit it to Git.** Anyone can recreate it with `npm install`.
- **`package-lock.json`** records the **exact** version of every package installed. **Do commit it**, so everyone (and your server) installs the same versions.

```text
# .gitignore
node_modules/
.env
```

## Auto-restart while developing

Restarting the server after every change gets old fast:

```bash
node --watch src/server.js       # built into Node 22+
# or the classic tool:
npm install -D nodemon
npx nodemon src/server.js
```

Put it in a script so you just run `npm run dev`.

## Choosing packages wisely

Before installing a package, check on npmjs.com:

- **Weekly downloads** (popular = well tested),
- **Last publish date** (maintained?),
- **Open issues** and a real GitHub repository,
- whether you need it at all: a 3-line function doesn't need a package.

Run `npm audit` now and then to see known security problems in your dependencies.

:::try Try it yourself
1. Create a project with `npm init -y`. Add a `dev` script using `node --watch`.
2. Create `utils/price.js` that exports `withTax(price)` and `formatINR(amount)` (use `new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })`).
3. Import both in `index.js` and print the price of a ₹999 item with tax.
4. Then convert the project to ES Modules (`"type": "module"`) and fix the imports.
:::

:::quiz
Q: What does `module.exports = { add }` do?
- Runs the add function
- *Shares add so other files can require it
- Installs a package called add
> It's the CommonJS way to export.

Q: Should node_modules go into Git?
- Yes, always
- *No; it's recreated with npm install. Commit package-lock.json instead
> The lock file pins exact versions; node_modules is regenerated.

Q: A package goes from 4.2.1 to 5.0.0. What does that suggest?
- Only bug fixes
- New features, nothing broken
- *Breaking changes; check the upgrade guide
> A MAJOR version bump signals breaking changes.

Q: Where does a testing tool like Jest belong?
- dependencies
- *devDependencies (npm install -D)
> It's only needed while developing, not to run the app.
:::

:::remember
- A module is a file that exports what others need.
- CommonJS: `require` / `module.exports`. ES Modules: `import` / `export` + `"type": "module"`.
- `npm init -y`, `npm install pkg`, `npm install -D pkg`, `npm run script`.
- `^` allows minor and patch updates; MAJOR versions can break things.
- Ignore `node_modules` and `.env`; commit `package-lock.json`.
:::
