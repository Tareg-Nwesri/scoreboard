// Live actions over Socket.IO. Each one: validate (Zod), check role, run inside withMatchLock(),
// ack the caller, then broadcast after the commit.
import * as S from '../http/schemas.js';
import { AppError, toPublicError } from '../http/errors.js';
import { withMatchLock, AlreadyApplied } from '../db/tx.js';
import * as scoring from '../services/scoring.js';
import * as matches from '../services/matches.js';
import { broadcastMatch } from './bus.js';
import { reschedule } from '../services/timer.js';

const ACTIONS = {
  'score:set': { schema: S.ScoreSet, roles: ['referee', 'admin'], run: scoring.applySet },
  'score:add': { schema: S.ScoreAdd, roles: ['referee', 'admin'], run: scoring.applyAdd },
  'score:undo': { schema: S.ScoreUndo, roles: ['referee', 'admin'], run: scoring.applyUndo },
  'score:correct': { schema: S.ScoreCorrect, roles: ['admin'], run: scoring.applyCorrect },
  'ko:call': { schema: S.KoCall, roles: ['referee', 'admin'], run: scoring.applyKoCall },
  'ko:confirm': { schema: S.Plain, roles: ['admin'], run: matches.koConfirm },
  'ko:reject': { schema: S.Plain, roles: ['admin'], run: matches.koReject },
  'timer:start': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.timerStart },
  'timer:pause': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.timerPause },
  'timer:reset': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.timerReset },
  'timer:adjust': { schema: S.TimerAdjust, roles: ['operator', 'admin'], run: matches.timerAdjust },
  'match:show': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.show },
  'match:hide': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.hide },
  'match:clear': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.clear },
  'match:end': { schema: S.Plain, roles: ['operator', 'admin'], run: matches.end },
  'match:finish': { schema: S.Finish, roles: ['operator', 'admin'], run: matches.finish },
  'match:pickWinner': { schema: S.PickWinner, roles: ['admin'], run: matches.pickWinner },
  'match:cancel': { schema: S.Plain, roles: ['admin'], run: matches.cancel },
};

export function registerActions(socket, { allow }) {
  for (const [name, def] of Object.entries(ACTIONS)) {
    socket.on(name, async (msg, ack) => {
      if (typeof ack !== 'function') ack = () => {};
      const locale = socket.data.actor?.locale ?? 'ar';
      try {
        if (!allow()) throw new AppError('RATE_LIMITED');
        const actor = socket.data.actor;
        if (!actor || actor.role === 'public') throw new AppError('UNAUTHENTICATED');
        if (!def.roles.includes(actor.role)) throw new AppError('FORBIDDEN');
        const input = def.schema.parse(msg);
        const { match, event } = await withMatchLock(input.matchId, input.actionId, actor, (trx, m) => def.run(trx, m, actor, input));
        ack({ ok: true, version: match.version, match });
        reschedule(match);
        await broadcastMatch(match, { screenChanged: !!event.screenChanged });
      } catch (err) {
        if (err instanceof AlreadyApplied) return ack({ ok: true, repeated: true });
        ack({ ok: false, error: toPublicError(err, locale) });
      }
    });
  }
}

export const ACTION_NAMES = Object.keys(ACTIONS);
