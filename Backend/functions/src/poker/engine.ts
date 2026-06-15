// ─────────────────────────────────────────────────────────────────────────────
// engine.ts — shared "apply a betting action and resolve" routine.
//
// Used by playerAction (a player's own action), forceTimeout (auto fold/check
// for a stalled player), and leavePokerRoom (fold a leaver). Maps the room into
// the pure betting engine, applies the action, advances the turn / deals the
// next street / settles at showdown, and persists everything.
// ─────────────────────────────────────────────────────────────────────────────

import { Database } from 'firebase-admin/database';
import { PlayerAction, RoomData, PokerPhase } from '../../../../shared/types/schema';
import { POKER_CONSTANTS } from '../../../../shared/constants/game';
import {
  BettingState,
  BettingPlayer,
  applyAction,
  contenders,
  isBettingRoundComplete,
  nextActor,
  firstToActFrom,
  beginNextRound,
  seatOrder,
} from '../../../../shared/poker/betting';
import { buildPots, Contribution } from '../../../../shared/poker/pots';
import { settleShowdown } from '../../../../shared/poker/showdown';

export type ResolveResult = {
  ok: true;
  ended: boolean;
  phase: string;
  activePlayer: string | null;
  pot: number;
};

function toBettingState(room: RoomData): BettingState {
  const players: Record<string, BettingPlayer> = {};
  for (const [pid, p] of Object.entries(room.players ?? {})) {
    if (p.dropped) continue;
    players[pid] = {
      playerId: pid,
      seatIndex: p.seatIndex,
      chips: p.chips ?? 0,
      currentBet: p.currentBet ?? 0,
      totalBetThisHand: p.totalBetThisHand ?? 0,
      hasFolded: !!p.hasFolded,
      isAllIn: !!p.isAllIn,
      hasActedThisRound: !!p.hasActedThisRound,
    };
  }
  return {
    players,
    currentBet: room.currentBet ?? 0,
    minRaise: room.minRaise ?? room.blinds.bigBlind,
    bigBlind: room.blinds.bigBlind,
    pot: room.pot ?? 0,
    activePlayer: room.activePlayer ?? '',
  };
}

function dealStreet(phase: PokerPhase, deck: number[]): { phase: PokerPhase; cards: number[]; deck: number[] } {
  const take = phase === 'pre-flop' ? 3 : 1;
  const next: PokerPhase = phase === 'pre-flop' ? 'flop' : phase === 'flop' ? 'turn' : 'river';
  const cards = deck.slice(1, 1 + take); // burn deck[0]
  return { phase: next, cards, deck: deck.slice(1 + take) };
}

// Apply `action` for `playerId` (who must be the active player) and resolve the
// hand forward. Throws Error (caller maps to HttpsError) on an illegal action.
export async function applyAndResolve(
  db: Database,
  roomId: number | string,
  room: RoomData,
  playerId: string,
  action: PlayerAction,
  amount: number | undefined,
): Promise<ResolveResult> {
  const applied = applyAction(toBettingState(room), playerId, action, amount);
  if (!applied.ok) throw new Error(applied.error);

  let state = applied.state;
  let phase = room.phase ?? 'pre-flop';
  const community = room.communityCards ? [...room.communityCards] : [];
  const order = seatOrder(state);
  const seatOrderIds = order.map(p => p.playerId);
  const nameByPlayer: Record<string, string> = {};
  for (const pid of seatOrderIds) nameByPlayer[pid] = room.players[pid].userName;

  const privSnap = (await db.ref(`roomPrivate/${roomId}`).get()).val() ?? {};
  let deck: number[] = privSnap._deck ?? [];
  const holeCardsByPlayer: Record<string, number[]> = {};
  for (const pid of seatOrderIds) {
    holeCardsByPlayer[pid] = privSnap[room.players[pid].userId]?.holeCards ?? [];
  }

  const updates: Record<string, unknown> = {};
  const base = `room/${roomId}`;
  let ended = false;

  const settleAndEnd = (
    reason: 'showdown' | 'all-folded',
    winnersByPot: { potAmount: number; winners: string[]; winnerNames: string[]; handDescription: string }[],
    payouts: Record<string, number>,
  ) => {
    for (const [pid, amt] of Object.entries(payouts)) state.players[pid].chips += amt;
    updates[`${base}/status`] = 'ended';
    updates[`${base}/activePlayer`] = null;
    updates[`${base}/turnDeadline`] = null;
    updates[`${base}/phase`] = reason === 'showdown' ? 'showdown' : phase;
    updates[`${base}/result`] = { winnersByPot, reason, endedAt: Date.now() };
    for (const pid of contenders(state).map(p => p.playerId)) {
      updates[`${base}/players/${pid}/holeCards`] = holeCardsByPlayer[pid];
    }
    ended = true;
  };

  if (contenders(state).length <= 1) {
    const winner = contenders(state)[0];
    settleAndEnd('all-folded', [{
      potAmount: state.pot,
      winners: [winner.playerId],
      winnerNames: [nameByPlayer[winner.playerId]],
      handDescription: '',
    }], { [winner.playerId]: state.pot });
  } else {
    let resolved = false;
    while (!resolved) {
      if (!isBettingRoundComplete(state)) {
        state = { ...state, activePlayer: nextActor(state, playerId)! };
        resolved = true;
        break;
      }
      if (phase === 'river') {
        const contributions: Contribution[] = order.map(p => ({
          playerId: p.playerId,
          totalBet: state.players[p.playerId].totalBetThisHand,
          folded: state.players[p.playerId].hasFolded,
        }));
        const pots = buildPots(contributions);
        const { payouts, winnersByPot } = settleShowdown(pots, holeCardsByPlayer, community, seatOrderIds, nameByPlayer);
        settleAndEnd('showdown', winnersByPot, payouts);
        resolved = true;
        break;
      }
      const dealt = dealStreet(phase, deck);
      phase = dealt.phase;
      community.push(...dealt.cards);
      deck = dealt.deck;
      state = beginNextRound(state);
      const first = firstToActFrom(state, room.dealerIndex);
      if (first === null) continue; // all-in run-out: keep dealing
      state = { ...state, activePlayer: first };
      resolved = true;
    }
  }

  for (const p of order) {
    const st = state.players[p.playerId];
    const pp = `${base}/players/${p.playerId}`;
    updates[`${pp}/chips`] = st.chips;
    updates[`${pp}/currentBet`] = st.currentBet;
    updates[`${pp}/totalBetThisHand`] = st.totalBetThisHand;
    updates[`${pp}/hasFolded`] = st.hasFolded;
    updates[`${pp}/isAllIn`] = st.isAllIn;
    updates[`${pp}/hasActedThisRound`] = st.hasActedThisRound;
  }
  updates[`${base}/players/${playerId}/lastAction`] = action;
  updates[`${base}/pot`] = state.pot;
  updates[`${base}/currentBet`] = state.currentBet;
  updates[`${base}/minRaise`] = state.minRaise;
  updates[`${base}/communityCards`] = community;
  updates[`${base}/actionNumber`] = (room.actionNumber ?? 0) + 1;
  if (!ended) {
    updates[`${base}/phase`] = phase;
    updates[`${base}/activePlayer`] = state.activePlayer;
    updates[`${base}/turnDeadline`] = Date.now() + POKER_CONSTANTS.TURN_TIME_LIMIT_MS;
  }
  updates[`roomPrivate/${roomId}/_deck`] = deck;

  await db.ref().update(updates);

  return {
    ok: true,
    ended,
    phase: ended ? (updates[`${base}/phase`] as string) : phase,
    activePlayer: ended ? null : state.activePlayer,
    pot: state.pot,
  };
}
