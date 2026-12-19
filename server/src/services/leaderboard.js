// Daily leaderboard: ranks teams by points scored in the matches finished during a day.
import { getKnex } from '../db/knex.js';
import { AppError } from '../http/errors.js';
import { matchTotals, cardsOf } from './totals.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const round1 = (n) => Math.round(n * 10) / 10;

export const dayView = (d) => ({ id: d.id, label: d.label, startedAt: Number(d.started_at), closedAt: d.closed_at == null ? null : Number(d.closed_at) });

// The open day of an event; the first one starts when the event was created.
export async function openDay(db, eventId) {
  const day = await db('leaderboard_days').where({ event_id: eventId }).whereNull('closed_at').orderBy('id', 'desc').first();
  if (day) return day;
  const e = await db('events').where({ id: eventId }).first();
  if (!e) throw new AppError('NOT_FOUND');
  const t = Date.now();
  const [row] = await db('leaderboard_days').insert({ event_id: eventId, started_at: e.created_at ?? t, created_at: t, updated_at: t }).returning('id');
  return db('leaderboard_days').where({ id: row?.id ?? row }).first();
}

// Standings for matches finished in [from, to). Every team of the event is listed, best first.
export async function standings(db, eventId, from, to = null) {
  const teams = await db('teams').where({ event_id: eventId }).orderBy(['sort_order', 'id']);
  let q = db('matches').where({ event_id: eventId, status: 'finished' }).whereNull('bracket_id').where('finished_at', '>=', from); // finals kept apart
  if (to != null) q = q.where('finished_at', '<', to);
  const matches = await q;
  const cells = matches.length ? await db('score_cells').whereIn('match_id', matches.map((m) => m.id)) : [];
  const rows = Object.fromEntries(teams.map((t) => [t.id, {
    teamId: t.id, name: t.name, shortName: t.short_name, color: t.color, logoUrl: t.logo_path ? `/uploads/${t.logo_path}` : null,
    played: 0, wins: 0, draws: 0, losses: 0, koWins: 0, points: 0,
  }]));
  for (const m of matches) {
    const mc = cells.filter((c) => c.match_id === m.id);
    const totals = matchTotals(m, mc, cardsOf(mc));
    for (const tot of totals) {
      const r = rows[tot.teamId];
      if (!r) continue;
      r.played += 1;
      // "No combining" events have no total: count the sum of the cards instead.
      r.points = round1(r.points + (tot.total ?? sum(tot.perCard ?? [])));
      if (m.winner_team_id == null) r.draws += 1;
      else if (m.winner_team_id === tot.teamId) {
        r.wins += 1;
        if (m.win_method === 'ko') r.koWins += 1;
      } else r.losses += 1;
    }
  }
  const list = Object.values(rows).sort((a, b) => b.points - a.points || b.wins - a.wins || b.koWins - a.koWins || a.losses - b.losses || a.name.localeCompare(b.name, 'ar'));
  // Equal points, wins and KO wins share a rank (1, 2, 2, 4).
  list.forEach((r, i) => {
    const p = list[i - 1];
    r.rank = p && p.points === r.points && p.wins === r.wins && p.koWins === r.koWins ? p.rank : i + 1;
  });
  return list;
}

export async function dayStandings(db, day) {
  if (day.closed_at != null && day.snapshot) return JSON.parse(day.snapshot);
  return standings(db, day.event_id, Number(day.started_at), day.closed_at == null ? null : Number(day.closed_at));
}

// Leaderboard for one day (default: the open one) plus the list of days.
export async function leaderboard(db, eventId, dayId = null) {
  const open = await openDay(db, eventId);
  const day = dayId ? await db('leaderboard_days').where({ id: dayId, event_id: eventId }).first() : open;
  if (!day) throw new AppError('NOT_FOUND');
  const days = await db('leaderboard_days').where({ event_id: eventId }).orderBy('started_at', 'desc').orderBy('id', 'desc');
  return { day: dayView(day), days: days.map(dayView), rows: await dayStandings(db, day) };
}

// Reset: closes the open day and opens a new one, in one transaction.
// The client sends the id of the day it saw, so a double press (or two admins) closes it only once.
export async function resetDay(eventId, seenDayId, label = null) {
  const knex = getKnex();
  return knex.transaction(async (trx) => {
    // Lock: first write in the transaction (SQLite write lock; PostgreSQL row lock on the event).
    const n = await trx('events').where({ id: eventId }).update({ updated_at: Date.now() });
    if (n === 0) throw new AppError('NOT_FOUND');
    const day = await openDay(trx, eventId);
    if (seenDayId != null && day.id !== seenDayId) throw new AppError('DAY_ALREADY_RESET');
    const t = Date.now();
    const rows = await standings(trx, eventId, Number(day.started_at), t);
    await trx('leaderboard_days').where({ id: day.id }).update({ closed_at: t, snapshot: JSON.stringify(rows), label: label ?? day.label, updated_at: t });
    await trx('leaderboard_days').insert({ event_id: eventId, started_at: t, created_at: t, updated_at: t });
    return { closedDayId: day.id };
  });
}
