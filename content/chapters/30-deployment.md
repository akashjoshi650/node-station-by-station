# Deployment: Putting Your API Online

:::learn
- What "deploying" means, and what changes between your laptop and a server
- Getting production-ready: env vars, start scripts, CORS, health checks
- Deploying to a platform (Render or Railway) with a managed database
- Running your own server with PM2 and Nginx
- Docker and Docker Compose, from zero
:::

## What deploying means

Right now your API runs on `localhost`: only your computer can reach it. **Deploying** means running it on a computer that's **always on** and reachable from the internet, with a real URL like `https://notes-api.onrender.com`.

[[fig:deploy-arch|In production: users reach your app over HTTPS through the host's proxy; your app talks to a managed database; secrets come from environment variables.]]

| On your laptop | In production |
|---|---|
| `.env` file | Environment variables set in the host's dashboard |
| Local MySQL/Postgres | A **managed database** (backups, updates handled for you) |
| `npm run dev` with `--watch` | `npm start`, restarted automatically if it crashes |
| `http://localhost:3000` | `https://your-app.example.com` (HTTPS) |
| Detailed errors | Generic errors, real ones in logs |

## Step 1: get production-ready

```json
// package.json
{
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "dev": "node --watch --env-file=.env src/server.js",
    "start": "node src/server.js"
  }
}
```

:::warn --env-file in production
Hosts inject environment variables directly, and there's no `.env` file on the server. `node --env-file=.env` **fails** if the file is missing, so use plain `node src/server.js` for `start` (or Node 22+'s `--env-file-if-exists=.env`).
:::

Checklist:

- `PORT` comes from `process.env.PORT` (hosts choose it).
- `NODE_ENV=production`.
- `CLIENT_ORIGIN` is your real frontend URL (for CORS).
- `app.set("trust proxy", 1)` so `secure` cookies, `req.ip` and rate limiting work behind the host's proxy.
- A `/api/health` endpoint.
- `.env` is in `.gitignore`, and nothing secret is in the code.
- Code is pushed to GitHub.

## Option A: a platform (easiest)

**Platform-as-a-Service** hosts like **Render**, **Railway**, **Fly.io** and **Koyeb** take your GitHub repo, install, build, run and give you HTTPS. You don't manage the server.

### Deploying to Render (the general flow is the same everywhere)

1. **Create the database**: Render → New → PostgreSQL (or use a MySQL provider such as Aiven, or Railway's MySQL). Copy the **internal** connection URL.
2. **Create the web service**: New → Web Service → connect your GitHub repo.
3. **Settings**:
   - Build command: `npm ci` (add `&& npx prisma migrate deploy` if you use Prisma)
   - Start command: `npm start`
   - Health check path: `/api/health`
4. **Environment variables**: `NODE_ENV=production`, `DATABASE_URL` (or `DB_HOST`, `DB_USER`…), `JWT_SECRET`, `CLIENT_ORIGIN`.
5. **Create the tables**: run your `schema.sql` against the new database once (from a database GUI or the host's shell), or let migrations do it.
6. **Deploy**. Every push to `main` now redeploys automatically.

:::tip Free tiers have catches
Free plans change often. Typical limits: the app **sleeps** after some idle time (the first request then takes ~30–60 seconds), and free databases may expire or have small limits. Check the host's current pricing page, and use a paid tier for anything real.
:::

### Managed databases

| Provider | Database |
|---|---|
| Neon, Supabase | PostgreSQL (generous free tiers) |
| Render, Railway | PostgreSQL / MySQL alongside your app |
| Aiven, PlanetScale | MySQL / PostgreSQL |
| AWS RDS, Google Cloud SQL, Azure | Everything, for bigger setups |

Most require **SSL**: `ssl: { rejectUnauthorized: true, ca: process.env.DB_CA }` with the provider's certificate, or follow their Node.js connection guide.

## Option B: your own server (a VPS)

A **VPS** (DigitalOcean, Hetzner, AWS Lightsail, Linode) is a Linux computer you rent and manage yourself. More control, more responsibility.

```bash
# on the server (Ubuntu)
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs nginx
git clone https://github.com/you/notes-api.git && cd notes-api
npm ci --omit=dev
```

### PM2: keep it running

```bash
sudo npm install -g pm2
pm2 start src/server.js --name notes-api -i max      # -i max = one process per CPU core (cluster mode)
pm2 save && pm2 startup                              # restart on reboot
pm2 logs notes-api                                   # view logs
pm2 reload notes-api                                 # zero-downtime restart after a deploy
```

### Nginx: the front door

Nginx receives traffic on ports 80/443 and passes it to your app on port 3000 (a **reverse proxy**):

```nginx
# /etc/nginx/sites-available/notes-api
server {
  server_name api.example.com;
  location / {
    proxy_pass http://localhost:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Then free HTTPS with Let's Encrypt: `sudo certbot --nginx -d api.example.com`.

## Docker: "it works on my machine", everywhere

**Docker** packages your app with **exactly** the Node version and files it needs into an **image**. That image runs the same on your laptop, a teammate's computer and any server.

:::analogy A shipping container
Before shipping containers, every port loaded cargo differently. A standard container fits every ship, train and truck. A Docker image is a standard box for software: whatever's inside, every host knows how to run it.
:::

| Word | Means |
|---|---|
| **Image** | The packaged app (a recipe, built once) |
| **Container** | A running copy of an image |
| **Dockerfile** | The instructions to build the image |
| **Docker Compose** | Runs several containers together (app + database) |

### A Dockerfile

```dockerfile
# Dockerfile
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev          # copied first, so this layer is cached when only code changes

COPY src ./src
USER node                      # don't run as root
EXPOSE 3000
CMD ["node", "src/server.js"]
```

```text
# .dockerignore
node_modules
.env
.git
tests
```

```bash
docker build -t notes-api .
docker run -p 3000:3000 --env-file .env notes-api
```

### Docker Compose: app + database together

```yaml
# compose.yaml
services:
  db:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: secret
      MYSQL_DATABASE: notes_api
    volumes:
      - dbdata:/var/lib/mysql                         # keep data between restarts
      - ./schema.sql:/docker-entrypoint-initdb.d/schema.sql   # runs on first start
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-psecret"]
      interval: 5s
      retries: 10

  api:
    build: .
    ports: ["3000:3000"]
    environment:
      DB_HOST: db                                      # the service name is the hostname
      DB_USER: root
      DB_PASSWORD: secret
      DB_NAME: notes_api
      JWT_SECRET: change-me-to-a-long-random-string-of-48-chars
      CLIENT_ORIGIN: http://localhost:5173
    depends_on:
      db: { condition: service_healthy }

volumes:
  dbdata:
```

(The capstone's `schema.sql` starts with `DROP DATABASE … CREATE DATABASE … USE`, which is fine here because it only runs on the very first start.)

```bash
docker compose up --build        # start everything
docker compose logs -f api       # follow the app's logs
docker compose down              # stop (add -v to also delete the database volume)
```

A new teammate now runs **one command** to get the whole stack working.

## After deploying

- **Monitor**: uptime checks (UptimeRobot, Better Stack) on `/api/health`; error tracking with **Sentry**.
- **Logs**: the host's log viewer, or ship pino logs to a log service.
- **Backups**: turn on automatic database backups, and test restoring one.
- **CI/CD**: GitHub Actions runs your tests on every push; the host deploys only if they pass.
- **Scaling**: more instances behind the load balancer (which is why sessions and rate limits need Redis, and uploads need object storage).

:::try Try it yourself
1. Get the capstone production-ready using the checklist.
2. Deploy it to Render or Railway with a managed database, and hit `/api/health` on the live URL.
3. Write a Dockerfile and `compose.yaml` and run the whole stack with `docker compose up`.
4. Add the live URL and a "How to run locally" section to your README.
:::

:::quiz
Q: Where do secrets come from in production?
- A .env file committed to GitHub
- *Environment variables set in the host's dashboard
> Never commit secrets; hosts inject them at runtime.

Q: Why app.set("trust proxy", 1) on Render, Railway or behind Nginx?
- It's faster
- *So Express trusts the proxy's headers: secure cookies, real client IPs and rate limits work
> Without it, Express thinks every request is plain HTTP from the proxy.

Q: Docker image vs container?
- Same thing
- *An image is the packaged recipe; a container is a running copy of it
> Build once, run many containers.

Q: In Compose, how does the api container reach the database?
- localhost
- *By the service name, e.g. DB_HOST=db
> Compose gives each service a hostname on its network.
:::

:::remember
- Production: env vars from the host, a managed database, HTTPS, `npm start`, `trust proxy`, `/api/health`.
- Platforms (Render, Railway, Fly) deploy from GitHub; free tiers sleep or expire.
- A VPS needs PM2 (keep alive, cluster) and Nginx (reverse proxy, HTTPS with certbot).
- Docker: Dockerfile → image → container. Compose runs app + database with one command.
- After launch: monitoring, error tracking, backups, CI/CD.
:::
