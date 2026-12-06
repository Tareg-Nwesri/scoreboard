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
| `/live/<slug>` | Public page |
| `/embed/<slug>` | Compact public board for an `<iframe>` |

Referee and operator links are made in Admin → Referees. A link is shown once; "New link" stops the old one at once.

## Run on a laptop (development)

```bash
npm install
ADMIN_PASSWORD=choose-one npm run seed:demo   # optional demo event; prints referee links
npm run dev                                   # server :3000 + web :5173
```

Open http://localhost:5173/admin. Without `ADMIN_PASSWORD` the first start prints a generated password.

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
