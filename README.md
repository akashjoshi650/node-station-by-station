# Node, Station by Station

A free, zero-to-hero guide to **backend development with Node.js, Express and SQL**, laid out like a metro map. It's written so that **anyone can follow it, even with no coding experience**: plain words, everyday analogies, diagrams, live demos and a quiz at every stop.

**Open the guide:** https://akashjoshi650.github.io/node-station-by-station/

It installs as an app (PWA) and works **offline**, including the SQL playground.

![The metro map of the course](docs/map.png)

## What's inside

**34 stations on 6 lines:**

| Line | Stations |
|---|---|
| 🔴 Foundations | Start here · How the web works · Your developer setup · JavaScript from zero · JavaScript for the backend · Async JavaScript |
| 🔵 Node.js | What is Node.js? · Modules and npm · Core modules · Streams and blocking · HTTP deep dive · A server without Express |
| 🟡 Express | Hello Express · Middleware · REST APIs · Errors and validation · MVC and structure |
| 🟢 SQL | SQL from zero · Creating tables · GROUP BY and JOINs · SQL level-up · Database design |
| 🟣 Data and users | Node meets SQL · ORMs: Prisma · Cookies and sessions · Auth: bcrypt and JWT · Security checklist |
| 🩷 Real world | Uploads, logs, shutdown · Testing APIs · Capstone: Notes API · Deployment · Debugging · Practice exercises · Interview prep |

**Every station has:** a "what you'll learn" list, analogies for the tricky ideas, copy-ready code, "try it yourself" tasks, a quiz and a summary.

**Live demos you can play with in the page:**

- **Event loop stepper**: predict the output, then watch the call stack and the microtask and task queues, step by step.
- **Raw HTTP request builder**: see the actual text a request and response are made of.
- **Express route matcher**: which route matches, and what lands in `req.params` and `req.query`.
- **Middleware chain**: break things on purpose (forget `next()`, send broken JSON) and watch what happens.
- **A working REST API** with pagination, search and sorting.
- **A real SQL database (SQLite) in your browser**, with six practice data sets: basics, creating tables, JOINs, window functions, transactions, and a practice shop.
- **SQL injection**: attack a login with `' OR 1=1 --`, then fix it with placeholders.
- **Cookie options simulator**: httpOnly, secure and sameSite, and what the browser sends or blocks.
- **Password hashing**: a fast hash vs a slow salted hash, with real timings.
- **JWT**: sign a real token, decode it, tamper with it and watch verification fail.

![SQL playground](docs/sql-playground.png)

![Event loop demo](docs/event-loop.png)

**Plus:** 19 diagrams, a complete step-by-step capstone project (a secure Notes API with MySQL, Zod, bcrypt, JWT and roles), 27 exercises with hidden solutions, 76 interview questions as flash cards, a self-check list that remembers your ticks, a debugging dictionary, search, dark mode and progress tracking.

## Suggest a station

Missing a topic, found a mistake, or have an idea for a demo? [Open a suggestion](https://github.com/akashjoshi650/node-station-by-station/issues/new?template=suggest-a-station.yml). Good suggestions get added to the map with credit to you.

## Run or change it yourself

The site is plain HTML, CSS and JavaScript. The chapters are Markdown files that a small Python script turns into the app.

```bash
git clone https://github.com/akashjoshi650/node-station-by-station.git
cd node-station-by-station
pip install -r requirements.txt
python scripts/build.py          # builds everything into app/
python -m http.server -d app 8000
# open http://localhost:8000
```

You can also just double-click `app/index.html`: the guide works straight from your disk.

| Folder | What's in it |
|---|---|
| `content/chapters/` | One Markdown file per station |
| `content/course.json` | The lines, station names and course settings |
| `content/diagrams/` | The SVG diagrams (made by `scripts/diagrams.py`) |
| `static/` | The app shell: `index.html`, `style.css`, `app.js`, `demos.js`, fonts, icons, and sql.js in `vendor/` |
| `scripts/` | `build.py` (Markdown → app), `diagrams.py`, the service worker template |
| `app/` | The built site (what gets deployed) |

**Writing a station:** besides normal Markdown, chapters use boxes like `:::tip`, `:::warn`, `:::analogy Title`, `:::try`, `:::remember`, quizzes with `:::quiz`, flash cards with `:::qa`, diagrams with `[[fig:name|caption]]` and demos with `[[demo:name]]` or `[[demo:sql:joins]]`.

### Deploying your own copy

- **GitHub Pages:** in your fork, go to **Settings → Pages → Source: GitHub Actions**. The included workflow builds and deploys on every push to `main`.
- **Netlify:** connect the repo; `netlify.toml` publishes the `app` folder.

## Credits

Built by **Akash Joshi**, from his personal Node, Express and SQL study guide, with help from AI (Claude). The same format as [React, Station by Station](https://github.com/akashjoshi650/react-station-by-station).

The SQL playground uses [sql.js](https://github.com/sql-js/sql.js) (MIT licence). Fonts: Figtree and JetBrains Mono (SIL Open Font License).

Licence: [MIT](LICENSE).
