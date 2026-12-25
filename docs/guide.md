# Screens and daily use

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
