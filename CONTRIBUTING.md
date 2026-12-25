# Contributing

Thanks for helping. Small, focused changes are the easiest to review and merge.

## Report a bug or suggest a feature

Open an issue. For a bug, include what you did, what you expected, what happened, and your browser and
Node.js versions. Remove referee, operator and admin links from screenshots and logs: anyone who has such
a link can use it.

If you find a security problem, please do not open a public issue. Use **Security → Report a
vulnerability** on the GitHub repository.

## Set up

Follow [Try it](README.md#try-it) in the README. The code is in these folders:

| Folder | What it holds |
|---|---|
| `server/` | Express API, Socket.IO live actions, Knex migrations, tests |
| `web/` | React app: admin, referee pad, public pages, OBS overlays |
| `obs-bridge/` | Optional OBS scene switching and replays |
| `worker/` | Optional read-only public mirror on Cloudflare |

## Before you open a pull request

- Talk about larger changes in an issue first, so nobody does work that cannot be merged.
- Run `npm test`. If you touched scoring, also run `npm run test:concurrency`.
- Run `npm run build`, and `npm test -w web` to check that both languages have the same texts.
- Put every visible text in both `web/src/locales/en.json` and `ar.json`. If you do not write Arabic,
  use the English text there and say so in the pull request.
- Check the page in both directions, right-to-left and left-to-right.
- Change live match data only inside `withMatchLock()` (`server/src/db/tx.js`), and use the transaction
  it gives you. SQLite runs on a single connection, so a query outside that transaction will hang.
- Add a new migration for a database change. Never edit one that has already been released.

## Good places to start

- A translation into another language
- Testing on PostgreSQL
- QR codes for the referee links
- Presets for other judged sports
