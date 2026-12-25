# Scoreboard

A self-hosted live scoreboard for judged matches, built for robot-combat events and streamed through
OBS. Referees score from their phones, one operator controls what is on stream, and viewers follow a
public page. The interface is in Arabic (right-to-left) and English.

![Full-screen overlay in OBS](docs/images/overlay.png)

| Referee pad (phone) | Live control | Leaderboard |
|---|---|---|
| ![Referee pad](docs/images/referee.png) | ![Live control](docs/images/live-control.png) | ![Leaderboard](docs/images/leaderboard.png) |

## What it does

- **Scoring from phones.** Each referee gets a private link; there is no app to install and no account to
  create. Referees can share one card, or score separately and have their points combined.
- **Your own criteria.** Name them, set the point range, add quick buttons. Knockouts are supported.
- **OBS overlays.** Transparent browser sources: full screen, lower bar, leaderboard, bracket and draw.
- **Event tools.** Match clock, daily leaderboard, spin-wheel draw, knockout finals with byes, team
  import from CSV, and a history of every score change.
- **Safe under simultaneous taps.** Each live action is one locked database transaction, and a retried
  tap is never counted twice.

## Try it

You need Node.js 22 and Git.

```bash
git clone https://github.com/Tareg-Nwesri/scoreboard.git
cd scoreboard
npm install
npm run seed:demo -- demo en    # sample event; prints the admin password and the referee links
npm run dev                     # server on :3000, web app on :5173
```

Open http://localhost:5173/admin and sign in as `admin` with the printed password. The app starts in
Arabic; press **English** on the sign-in page to switch. Then open one of the printed referee links in
another window, put a match on screen from the **Live** page, start the clock, and score.

The overlay is at http://localhost:5173/overlay/demo?lang=en.

## Run it at an event

- [Docker Compose, VPS, backups and the optional Cloudflare mirror](docs/deployment.md)
- [Every screen and its address](docs/guide.md)
- [OBS bridge](obs-bridge/README.md): optional automatic scene switching and highlight replays

## Current limits

- One organizer account per installation.
- SQLite is what has been used and tested. The code goes through Knex with PostgreSQL in mind, but
  PostgreSQL has not been tested.
- Every match is between two teams.

## How live changes stay safe

Every live action runs through `withMatchLock()` (`server/src/db/tx.js`): one transaction that first
bumps the match `version` (taking the lock), checks the `actionId` was not applied before, applies the
change, writes the history row, and commits. Screens are only told after the commit. Retries reuse the
same `actionId`, so a retry is never applied twice.

## Tests

```bash
npm test                  # unit, REST and live actions (Vitest)
npm run test:concurrency  # 4 referees x 20 rounds at the same moment: the total must be exactly 80
```

## Contributing

Bug reports, translations and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
