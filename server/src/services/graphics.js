// Stream graphics: each is its own OBS source and is switched on and off by itself.
//   lower    lower third (a name and a line under it), picked from a saved list
//   sponsor  sponsor logos, one after another
//   lineup   the people of the two teams on screen
//   stats    today's numbers of the two teams on screen, side by side
//   feature  a full-screen card: headline, text and an image, picked from a saved list
// Stored as JSON on the event: { lower: { on, currentId, items }, sponsor: { on, seconds, items },
// lineup: { on }, stats: { on }, feature: { on, currentId, items } }.
import { getKnex } from '../db/knex.js';
import { json } from '../db/dialect.js';
import { AppError } from '../http/errors.js';
import { leaderboard } from './leaderboard.js';
import { eventView, teamView } from './matchState.js';

export const KINDS = ['lower', 'sponsor', 'lineup', 'stats', 'feature'];
const FULL_SCREEN = ['lineup', 'stats', 'feature']; // these cover the picture: one at a time
const PICKED = ['lower', 'feature']; // these show one item of their list

const EMPTY = {
  lower: { on: false, currentId: null, items: [] },
  sponsor: { on: false, seconds: 8, items: [] },
  lineup: { on: false },
  stats: { on: false },
  feature: { on: false, currentId: null, items: [] },
};

function read(e) {
  let saved = null;
  try {
    saved = json(e.graphics);
  } catch {
    // broken value: start from empty
  }
  return Object.fromEntries(KINDS.map((kind) => [kind, { ...EMPTY[kind], ...saved?.[kind] }]));
}

const url = (p) => (p ? `/uploads/${p}` : null);
const withUrls = (g) => ({
  ...g,
  sponsor: { ...g.sponsor, items: g.sponsor.items.map((x) => ({ ...x, imageUrl: url(x.imagePath) })) },
  feature: { ...g.feature, items: g.feature.items.map((x) => ({ ...x, imageUrl: url(x.imagePath) })) },
});

// Everything, for the admin and the operator.
export async function graphicsView(eventId) {
  const e = await getKnex()('events').where({ id: eventId }).first();
  if (!e) throw new AppError('NOT_FOUND');
  return withUrls(read(e));
}

async function change(eventId, fn) {
  return getKnex().transaction(async (trx) => {
    // Lock first, so two people changing different graphics never undo each other.
    const n = await trx('events').where({ id: eventId }).update({ updated_at: Date.now() });
    if (!n) throw new AppError('NOT_FOUND');
    const g = read(await trx('events').where({ id: eventId }).first());
    fn(g);
    await trx('events').where({ id: eventId }).update({ graphics: JSON.stringify(g) });
    return withUrls(g);
  });
}

// Replaces the saved content of one graphic. If the item on screen was removed, the graphic goes off.
export function saveContent(eventId, kind, content) {
  return change(eventId, (g) => {
    g[kind] = { ...g[kind], ...content };
    if (PICKED.includes(kind) && !g[kind].items.some((x) => x.id === g[kind].currentId)) {
      g[kind].on = false;
      g[kind].currentId = null;
    }
    if (kind === 'sponsor' && !g.sponsor.items.length) g.sponsor.on = false;
  });
}

export function showGraphic(eventId, { kind, on, itemId }) {
  return change(eventId, (g) => {
    if (on && PICKED.includes(kind)) {
      if (!g[kind].items.some((x) => x.id === itemId)) throw new AppError('VALIDATION', { fields: 'itemId' });
      g[kind].currentId = itemId;
    }
    if (on && kind === 'sponsor' && !g.sponsor.items.length) throw new AppError('VALIDATION', { fields: 'items' });
    if (on && FULL_SCREEN.includes(kind)) for (const other of FULL_SCREEN) g[other].on = false;
    g[kind].on = on;
  });
}

// "Name, role" on each line -> [{ name, role }].
export function rosterList(text) {
  return String(text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, ...rest] = l.split(/[,،]/);
    return { name: name.trim(), role: rest.join(',').trim() || null };
  });
}

// What the OBS sources get: only what is showing now, so nothing prepared leaks out early.
export async function publicGraphics(e) {
  const knex = getKnex();
  const g = withUrls(read(e));
  const ev = eventView(e);
  const out = { lower: null, sponsor: null, lineup: null, stats: null, feature: null };
  const picked = (kind) => (g[kind].on ? (g[kind].items.find((x) => x.id === g[kind].currentId) ?? null) : null);
  out.lower = picked('lower');
  out.feature = picked('feature');
  if (g.sponsor.on && g.sponsor.items.length) out.sponsor = { seconds: g.sponsor.seconds, items: g.sponsor.items };
  if ((g.lineup.on || g.stats.on) && e.on_screen_match_id) {
    const m = await knex('matches').where({ id: e.on_screen_match_id }).first();
    const rows = await knex('teams').whereIn('id', [m.team_a_id, m.team_b_id]);
    const teams = [m.team_a_id, m.team_b_id].map((id) => rows.find((r) => r.id === id));
    if (g.lineup.on) {
      out.lineup = { round: m.round_label, teams: teams.map((tm) => ({ ...teamView(tm), roster: rosterList(tm.roster) })) };
    }
    if (g.stats.on) {
      const board = await leaderboard(knex, e.id);
      out.stats = {
        round: m.round_label,
        teams: teams.map((tm) => {
          const r = board.rows.find((x) => x.teamId === tm.id);
          return { ...teamView(tm), rank: r.rank, played: r.played, wins: r.wins, koWins: r.koWins, points: ev.showBoardPoints ? r.points : null };
        }),
      };
    }
  }
  return {
    event: { id: ev.id, name: ev.name, slug: ev.slug, logoUrl: ev.logoUrl, language: ev.language, digits: ev.digits, theme: ev.theme },
    graphics: out,
  };
}
