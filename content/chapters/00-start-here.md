# Start Here

:::learn
- What a "backend developer" actually does, in one minute
- The map of this guide: 34 stations on 6 lines
- The free tools to install before you start
- How to study so it really sticks
:::

Welcome! This guide takes you from **"I have never written code"** to **building, securing, testing and deploying a real backend** with Node.js, Express and SQL. Every new word is explained the first time it appears. If something feels confusing, that's normal: re-read it, try the demo, and move on. It clicks with practice.

## What is a backend, in one minute?

Think about ordering food in an app like Swiggy or Zomato.

- What you **see and tap** (buttons, menus, photos) is the **frontend**.
- When you press "Place order", your phone sends a message over the internet to a computer somewhere else. That computer checks your address, saves the order, charges your card, and tells the restaurant. That hidden part is the **backend**.
- All the orders, menus and users are stored in a **database**.

:::analogy Think of a restaurant
The **frontend** is the dining room: the menu, the tables, what customers see. The **backend** is the kitchen: it takes orders, follows recipes, and sends food out. The **database** is the store room where all the ingredients are kept, neatly labelled. A backend developer builds the kitchen and organises the store room.
:::

In this guide you'll build kitchens with three tools:

| Tool | What it is | Restaurant comparison |
|---|---|---|
| **Node.js** | Lets you run JavaScript on a server (not just in a browser) | The kitchen building and its electricity |
| **Express** | A small library that makes building web servers easy | The kitchen's workflow: who takes orders, who cooks, who checks quality |
| **SQL** (MySQL or PostgreSQL) | The language for storing and finding data in a database | The labelled store room and the rules for using it |

## How every station works

- **"In this chapter you'll learn"** at the top, so you know where you're going.
- **"Think of it like…" boxes** that explain ideas with everyday life.
- **Small code examples**, built step by step, each with a **Copy** button.
- **Live demos** you can click right in the page, including a **real SQL database** that runs in your browser.
- **"Try it yourself"** tasks to do on your own computer.
- **A quick quiz** and a **"Remember"** list at the end.

Press **Mark as done** at the bottom of each station to fill in your map.

## The six lines

| Line | Stations | After this line you can… |
|---|---|---|
| 🔴 **Foundations** | How the web works, your setup, JavaScript from zero, async JavaScript | Read and write basic JavaScript and explain how websites talk to servers |
| 🔵 **Node.js** | Node, modules and npm, core modules, streams, HTTP, a server without Express | Run JavaScript on a server and understand requests and responses |
| 🟡 **Express** | Routing, middleware, REST APIs, errors and validation, MVC | Build a well-structured API |
| 🟢 **SQL** | SQL from zero, creating tables, JOINs, advanced SQL, database design | Design tables and write real queries |
| 🟣 **Data and users** | Node + SQL, ORMs, cookies and sessions, authentication, security | Save data safely and build sign-up and login |
| 🩷 **Real world** | Uploads and logs, testing, a full capstone project, deployment, debugging, practice, interviews | Ship a complete, tested API and talk about it in interviews |

## Tools to install (all free)

You don't need these for the first few stations, but install them before **"Your developer setup"**.

| Tool | Why | Where |
|---|---|---|
| **Node.js (LTS version)** | Runs your JavaScript | nodejs.org → the "LTS" button |
| **VS Code** | The code editor most developers use | code.visualstudio.com |
| **MySQL Community Server + MySQL Workbench** (or PostgreSQL + pgAdmin) | Your database and a window to look inside it | dev.mysql.com/downloads (or postgresql.org) |
| **An API tester**: Postman, or the **Thunder Client** / **REST Client** extension in VS Code | Send requests to your server and see the answers | postman.com or the VS Code extensions panel |
| **Git** | Saves versions of your code; needed to deploy | git-scm.com |

:::tip Don't have a database installed yet?
No problem. The SQL stations include a **real SQL database inside the page** (SQLite, compiled to run in the browser). You can practise every query there first, and install MySQL or PostgreSQL later.
:::

## How to study so it sticks

1. **Type the code yourself.** Don't just copy and paste. Your fingers learn too.
2. **Break things on purpose.** Delete a line and see what error appears. Errors are your teachers.
3. **Use the demos** before reading the long explanations. Seeing it first makes the words easier.
4. **Explain each station out loud** in two sentences. If you can't, re-read the "Remember" list.
5. **Build the capstone project** (station 29) yourself, then add one feature of your own.
6. **Keep a "mistakes" notebook.** Every bug you fix: what happened and why. It's the best interview preparation there is.

:::key You don't need to be "good at maths"
Backend development is mostly about **organising things clearly**: where data lives, which step happens first, what to do when something goes wrong. If you can follow a recipe and organise a cupboard, you can learn this.
:::

:::remember
- Frontend = what users see. Backend = the hidden kitchen. Database = the store room.
- Node.js runs JavaScript on a server; Express builds web servers; SQL stores and finds data.
- 34 stations on 6 lines, from zero to a deployed, tested API.
- Type the code, break things on purpose, and explain each station out loud.
:::
