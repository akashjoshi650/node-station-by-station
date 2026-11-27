# Your Developer Setup

:::learn
- How to install Node.js and check it works
- The terminal: what it is, and the 12 commands you'll actually use
- VS Code basics and the extensions worth installing
- How to run your very first JavaScript file
:::

## Installing Node.js

1. Go to **nodejs.org** and download the **LTS** version ("Long Term Support": the stable one).
2. Run the installer and accept the defaults.
3. Open a terminal (see below) and type:

```bash
node -v      # prints the Node version, e.g. v24.x.x
npm -v       # prints the npm version (npm comes with Node)
```

If you see version numbers, you're ready. If you see "command not found", close and reopen the terminal (or restart your computer) so it notices the new install.

## The terminal: talking to your computer in words

The **terminal** (also called the command line, console or shell) is a window where you type commands instead of clicking.

:::analogy Think of texting your computer
Instead of opening folders by double-clicking, you send short text messages: "go into this folder", "show me what's here", "run this file". It feels strange for a week, then it's faster than the mouse.
:::

How to open it:

- **Windows:** press the Windows key, type **PowerShell** (or **Terminal**) and press Enter. Or, in VS Code: **View → Terminal**.
- **Mac:** press Cmd + Space, type **Terminal**, press Enter.
- **Linux:** Ctrl + Alt + T.

### The commands you'll actually use

| Command | Does | Example |
|---|---|---|
| `pwd` | Show which folder you're in ("print working directory") | `pwd` |
| `ls` (Mac/Linux, PowerShell) / `dir` (Windows cmd) | List what's in this folder | `ls` |
| `cd folder` | Go into a folder | `cd projects` |
| `cd ..` | Go up one folder | `cd ..` |
| `mkdir name` | Make a new folder | `mkdir notes-api` |
| `code .` | Open the current folder in VS Code | `code .` |
| `node file.js` | Run a JavaScript file | `node app.js` |
| `npm init -y` | Start a new Node project | `npm init -y` |
| `npm install pkg` | Download a package | `npm install express` |
| `npm run name` | Run a script from package.json | `npm run dev` |
| **Ctrl + C** | **Stop** whatever is running (like your server) | |
| ↑ arrow | Bring back the last command | |

:::tip Tab saves you typing
Type the first few letters of a folder or file name and press **Tab**. The terminal completes it for you. It also prevents typos.
:::

### Paths: where things are

A **path** is the address of a file or folder:

- **Absolute path**: the full address from the top, e.g. `C:\Users\Asha\projects\notes-api` (Windows) or `/Users/asha/projects/notes-api` (Mac).
- **Relative path**: from where you are now. `./src/app.js` means "the `src` folder in this folder"; `../` means "one folder up".

## VS Code

VS Code is a free code editor. Open a whole project folder with **File → Open Folder** (or `code .` in the terminal).

Useful shortcuts:

| Shortcut (Windows / Mac) | Does |
|---|---|
| Ctrl + ` / Cmd + ` | Open the built-in terminal |
| Ctrl + P / Cmd + P | Quickly open any file by name |
| Ctrl + S / Cmd + S | Save (turn on **File → Auto Save** to never forget) |
| Ctrl + / / Cmd + / | Comment or uncomment a line |
| Alt + ↑ / ↓ | Move a line up or down |
| Shift + Alt + F | Format the file |

Extensions worth installing (Extensions panel, the four squares icon on the left):

- **Prettier**: formats your code automatically. Turn on **Format On Save** in settings.
- **ESLint**: warns about mistakes as you type.
- **Thunder Client** or **REST Client**: send requests to your API without leaving VS Code.
- **SQLTools** (+ the driver for MySQL or PostgreSQL), or use MySQL Workbench / pgAdmin.
- **Error Lens**: shows errors right on the line.

## Your first program

1. Create a folder and open it in VS Code:

```bash
mkdir hello-node
cd hello-node
code .
```

2. Create a file called `hello.js` with this inside:

```js
console.log("Hello from Node!");
console.log("2 + 3 =", 2 + 3);
```

3. In the VS Code terminal, run it:

```bash
node hello.js
```

You should see:

```text
Hello from Node!
2 + 3 = 5
```

`console.log(...)` prints whatever you give it to the terminal. It's your best friend for checking what your code is doing.

:::key You just ran JavaScript outside a browser
Normally JavaScript only runs inside web pages. **Node.js** lets it run anywhere: on your laptop, or on a server answering thousands of requests. That's what this whole guide builds on.
:::

## The REPL: a JavaScript calculator

Type just `node` (with no file) and press Enter. You get a `>` prompt where you can try JavaScript one line at a time:

```text
> 10 * 12
120
> "hello".toUpperCase()
'HELLO'
> .exit
```

Great for quick experiments. Exit with `.exit` or Ctrl + C twice.

## Installing a database (when you reach the SQL line)

- **MySQL**: install **MySQL Community Server** and **MySQL Workbench**. During setup, choose a root password and **write it down**.
- **PostgreSQL**: install **PostgreSQL** (it includes **pgAdmin**). Also choose and remember a password.
- **No install at all?** Use a free cloud database (Neon or Supabase for PostgreSQL, Aiven for MySQL), or practise in the in-browser SQL playground in this guide.

:::try Try it yourself
1. Install Node and check `node -v`.
2. In the terminal, create a folder `practice`, go into it, and open it in VS Code, using only commands.
3. Create `me.js` that prints your name, your age in days (`age * 365`), and today's date (`new Date().toDateString()`). Run it.
:::

:::quiz
Q: Which command shows the folder you're currently in?
- ls
- *pwd
- cd
> pwd = "print working directory". ls lists what's inside it.

Q: Your server is running in the terminal. How do you stop it?
- Close VS Code
- *Press Ctrl + C in that terminal
- Type stop
> Ctrl + C stops the running program.

Q: What does `node hello.js` do?
- Opens hello.js in the editor
- *Runs the JavaScript in hello.js with Node
- Installs hello.js
> `node <file>` runs a JavaScript file.
:::

:::remember
- Install the Node **LTS** version; check with `node -v` and `npm -v`.
- Terminal essentials: `pwd`, `ls`, `cd`, `cd ..`, `mkdir`, `code .`, `node file.js`, **Ctrl + C**.
- VS Code + Prettier + ESLint + an API tester is a great starting kit.
- `console.log()` prints to the terminal; `node` alone opens a quick playground.
:::
