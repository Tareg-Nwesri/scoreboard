# Scoreboard

Live scoreboard for events (first use: robot-fight event, 14 Dec 2026). Referees score from their
phones, the operator controls what OBS shows, viewers follow a public page. Arabic first (RTL),
English second.

Built from the approved LLD: React + Vite, Node/Express, Socket.IO, Knex. SQLite now, PostgreSQL
supported through the same Knex code.

## Screens

| Address | Who |
|---|---|
| `/admin` | Admin: live control, matches, teams, criteria, referees, history, settings |
| `/op/<secret>` | Stream operator: live control without setup menus |
| `/r/<secret>` | Referee pad (phone) |
| `/overlay/<slug>` | OBS browser source 1920x1080, transparent. `?layout=full` or `?layout=bar` to fix the layout; without it the operator's switch (full / bar / hidden) decides. `?lang=en` for English |
| `/overlay/<slug>/board` | OBS browser source: the full leaderboard, every team (two columns above 8 teams). `?top=N` to show only the first N |
| `/board/<slug>` | Public leaderboard page |
| `/live/<slug>` | Public page |
| `/embed/<slug>` | Compact public board for an `<iframe>` |

Referee and operator links are made in Admin → Referees. A link is shown once; "New link" stops the old one at once.

**Manual points.** Admin → Leaderboard (or "Manual points" under the operator console) adds or takes
away points for a team without a fight: `+1` / `−1`, any amount with *Add*, or *Set total* to make
today's total exactly a number (the difference is saved). Manual points add to fight points on
today's leaderboard, show on every leaderboard screen at once, can be undone, and are saved with the
day when it is reset.

## Run on a laptop (development)

```bash
npm install
ADMIN_PASSWORD=choose-one npm run seed:demo   # optional demo event; prints referee links
npm run dev                                   # server :3000 + web :5173
```

Open http://localhost:5173/admin. Without `ADMIN_PASSWORD` the first start prints a generated password.

## Run with Docker Compose

Needs Docker Desktop (Windows/Mac) or Docker Engine + the compose plugin (Linux). One container runs
the server and the built web app; the database and uploaded logos live in the `scoreboard-data`
volume, so they survive restarts, rebuilds and `docker compose down`.

```bash
cp .env.docker.example .env      # Windows: copy .env.docker.example .env
# edit .env: set SESSION_SECRET (64 random characters), ADMIN_PASSWORD and PUBLIC_URL
docker compose up -d --build     # first start migrates the database and creates the admin
```

Open http://localhost:3000/admin (or the port in `SCOREBOARD_PORT`). For phones on the same Wi-Fi,
set `PUBLIC_URL` to the computer's LAN address (e.g. `http://192.168.1.20:3000`) so referee links work.
If the normal `start-scoreboard.cmd` server is running too, close it or set `SCOREBOARD_PORT=3001`.

| Task | Command |
| --- | --- |
| Logs | `docker compose logs -f` |
| Update after `git pull` | `docker compose up -d --build` |
| Stop / start | `docker compose stop` / `docker compose start` |
| Back up (safe while running) | `docker compose exec scoreboard node src/db/backup.js` (files go to `/data/backups` in the volume) |
| Copy backups out | `docker compose cp scoreboard:/data/backups ./backups` |
| Demo event | `docker compose exec scoreboard node src/db/seeds/demo.js` |

**Bring in an existing database** (e.g. the one in `server/data`): stop the other server first, then

```bash
docker compose up -d --build && docker compose stop
docker compose run --rm -v "./server/data:/import" scoreboard node src/db/backup.js restore /import
docker compose start
```

`restore` reads `/import/scoreboard.db` (+ its `-wal`) and `/import/uploads`, checks the database,
backs up whatever the volume held before, and never writes to the source folder.
The OBS overlay links and the OBS bridge keep working: they only need the address and port.
`docker compose down -v` deletes the volume (all data): don't use `-v` unless you mean it.

## Backup copy on the home server (MariaDB / MySQL)

The scoreboard's own SQLite stays the main database. Optionally it also copies everything to a
MariaDB/MySQL database (for example on a home server) every `BACKUP_EVERY_MIN` minutes and about
10 seconds after each match finishes or a day is reset. The copy is backup only: the app never
reads from it, and if the home server is slow or offline, live scoring carries on and the copy
retries by itself.

1. On the home server, make an empty database and a user just for this:
   ```sql
   CREATE DATABASE scoreboard_backup CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'sb_backup'@'%' IDENTIFIED BY 'a-long-password';
   GRANT ALL ON scoreboard_backup.* TO 'sb_backup'@'%';
   ```
2. In `.env`: `BACKUP_DB_URL=mysql://sb_backup:a-long-password@HOME-SERVER:3306/scoreboard_backup`
   (special characters in the password must be URL-encoded), then restart the scoreboard.
3. Admin → Settings shows the last good copy, any error, and a "Copy now" button.

Tables are created by themselves as `sb_teams`, `sb_matches`, `sb_score_cells`, `sb_score_events`,
`sb_leaderboard_days`, ... with the same columns; each copy replaces the previous one in a single
transaction, and `sb_backup_runs` logs every copy. Password hashes and link secrets are not copied.
Logos are files: keep them with the regular file backup.

## Public mirror on Cloudflare (score.swe.com.ly)

Viewers (public page, OBS overlays, leaderboard) can be served from Cloudflare so a crowd of phones
never touches the event server. This server stays the only source of truth: admin, referees,
the database and the locking all stay here. It pushes what public screens may see to a Worker +
Durable Object (`worker/`), which keeps the latest snapshot, logos, and fans live updates out over
WebSockets (hibernation API, free plan). The mirror is read-only: it has no admin pages and no
login, and only accepts pushes signed with `PUSH_SECRET`. If it is down, scoring is not affected.

One-time setup (Cloudflare dashboard; deploys run through Cloudflare Workers Builds):
1. Cloudflare → `swe.com.ly` → DNS → Add record: type `AAAA`, name `score`, IPv6 `100::`,
   Proxy status **Proxied** (orange cloud).
2. Workers & Pages → `scoreboard` → Settings → Build (the Git link to this repo):
   *Root directory* `worker`, *Build command* `npm run build`, *Deploy command* `npx wrangler deploy`,
   production branch `main`. (The build installs the repo, builds the viewer pages into
   `worker/public`, then deploys the Worker, its Durable Object and the `score.swe.com.ly/*` route.)
3. Make a push secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
   Workers & Pages → `scoreboard` → Settings → Variables and Secrets → Add → type **Secret**,
   name `PUSH_SECRET`, value = that secret. It stays across deploys.
4. Merge to `main`; Workers Builds deploys it (the "Workers Builds: scoreboard" check turns green).
5. On the event server, in `.env`: `MIRROR_URL=https://score.swe.com.ly` and
   `MIRROR_SECRET=<the same secret>`, then restart. The log says `Public mirror on`.

Viewer links on the mirror: `https://score.swe.com.ly/live/<slug>`, `/overlay/<slug>`,
`/overlay/<slug>/board`, `/board/<slug>`, `/embed/<slug>`. Referee and admin links stay on the
event server. Test locally: `cd worker && npm install && npm run build && npx wrangler dev`
(put `PUSH_SECRET=...` in `worker/.dev.vars`, and point `MIRROR_URL` at http://127.0.0.1:8787).

## Tests

```bash
npm test                  # unit + REST + live actions (Vitest)
npm run test:concurrency  # 4 referees x 20 rounds at the same moment: total must be exactly 80
```

## Deploy on the VPS (Ubuntu, Nginx, PM2)

```bash
# once
sudo apt install -y nginx sqlite3
sudo npm i -g pm2
sudo mkdir -p /opt/scoreboard /var/lib/scoreboard/uploads /var/lib/scoreboard/backups
git clone <repo> /opt/scoreboard && cd /opt/scoreboard
cp .env.example .env && nano .env            # PUBLIC_URL, SESSION_SECRET, ADMIN_PASSWORD
npm ci && npm run build
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
sudo cp deploy/nginx.conf /etc/nginx/sites-available/scoreboard   # edit server_name
sudo ln -s /etc/nginx/sites-available/scoreboard /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d <subdomain>
sudo ufw allow 22,80,443/tcp && sudo ufw enable
```

Update: `git pull && npm ci && npm run build && pm2 restart scoreboard`. Migrations run on start.

## Back up and restore

- `deploy/backup.sh` makes a safe SQLite copy (plus logos), keeps 48. On event day run it every 30 minutes from cron.
- `deploy/restore.sh <backup.db> [uploads.tgz]` puts a backup back.

## Laptop fallback (if the VPS or internet fails)

1. Copy the newest backup to the laptop.
2. `DB_FILE=./scoreboard.db PUBLIC_URL=http://<laptop-ip>:3000 HOST=0.0.0.0 npm start` (after `npm run build`).
3. Phones join the laptop's Wi-Fi/hotspot and open the referee links with the laptop address
   (referee links contain the same secret, only the host changes). OBS uses `http://<laptop-ip>:3000/overlay/<slug>`.

## How live changes stay safe

Every live action runs through `withMatchLock()` (`server/src/db/tx.js`): one transaction that first
bumps the match `version` (taking the lock), checks the `actionId` was not applied before, applies the
change, writes the history row, and commits. Screens are only told after the commit. Retries reuse the
same `actionId`, so a retry is never applied twice.
