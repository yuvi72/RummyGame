// ─────────────────────────────────────────────────────────────────────────────
// betting.ts — Pure Texas Hold'em betting engine (Firebase-free).
//
// Operates on a self-contained BettingState so it is fully unit-testable. The
// Cloud Functions map RoomData <-> BettingState around a transaction. No turn
// advancement or street dealing happens here beyond what each helper documents.
//
// Bet/raise `amount` is the TARGET total for the round ("raise-to"), matching
// BettingPanel's minRaiseTotal hint. Chips actually paid = amount - currentBet.
// ─────────────────────────────────────────────────────────────────────────────

import { PlayerAction } from '../types/schema';

export type BettingPlayer = {
  playerId: string;
  seatIndex: number;
  chips: number;
  currentBet: number; // chips contributed in THIS betting round
  totalBetThisHand: number; // chips contributed across the whole hand
  hasFolded: boolean;
  isAllIn: boolean;
  hasActedThisRound: boolean;
};

export type BettingState = {
  players: Record<string, BettingPlayer>;
  currentBet: number; // highest currentBet this round
  minRaise: number; // minimum raise increment (size of last bet/raise)
  bigBlind: number; // minimum bet/raise floor
  pot: number;
  activePlayer: string;
};

export type ActionResult =
  | { ok: true; state: BettingState }
  | { ok: false; error: string };

// ── Queries ─────────────────────────────────────────────────────────────────
export const contenders = (s: BettingState): BettingPlayer[] =>
  seatOrder(s).filter(p => !p.hasFolded);

export const canActPlayers = (s: BettingState): BettingPlayer[] =>
  seatOrder(s).filter(p => !p.hasFolded && !p.isAllIn);

export function seatOrder(s: BettingState): BettingPlayer[] {
  return Object.values(s.players).sort((a, b) => a.seatIndex - b.seatIndex);
}

export function callAmount(s: BettingState, playerId: string): number {
  const p = s.players[playerId];
  if (!p) return 0;
  return Math.min(s.currentBet - p.currentBet, p.chips);
}

// First player able to act after the dealer (post-flop opener). Seats are
// 0..n-1 contiguous, so dealerIndex indexes directly into seat order.
export function firstToActFrom(
  s: BettingState,
  dealerIndex: number,
): string | null {
  const order = seatOrder(s);
  const n = order.length;
  for (let step = 1; step <= n; step++) {
    const p = order[(dealerIndex + step) % n];
    if (!p.hasFolded && !p.isAllIn) return p.playerId;
  }
  return null;
}

// Next player (by seat, wrapping) after `fromPlayerId` who can still act.
export function nextActor(s: BettingState, fromPlayerId: string): string | null {
  const order = seatOrder(s);
  const startIdx = order.findIndex(p => p.playerId === fromPlayerId);
  if (startIdx === -1) return null;
  for (let step = 1; step <= order.length; step++) {
    const p = order[(startIdx + step) % order.length];
    if (!p.hasFolded && !p.isAllIn) return p.playerId;
  }
  return null;
}

// A betting round is complete when no one is left to act: every player who can
// still act has acted this round AND has matched the current bet. If only one
// (or zero) contender remains unfolded, the round is also "complete".
export function isBettingRoundComplete(s: BettingState): boolean {
  if (contenders(s).length <= 1) return true;
  const actors = canActPlayers(s);
  if (actors.length === 0) return true;
  return actors.every(p => p.hasActedThisRound && p.currentBet === s.currentBet);
}

// ── Validation ────────────────────────────────────────────────────────────────
export function validateAction(
  s: BettingState,
  playerId: string,
  action: PlayerAction,
  amount?: number,
): { ok: boolean; error?: string } {
  const p = s.players[playerId];
  if (!p) return { ok: false, error: 'Unknown player' };
  if (s.activePlayer !== playerId) return { ok: false, error: 'Not your turn' };
  if (p.hasFolded) return { ok: false, error: 'You have folded' };
  if (p.isAllIn) return { ok: false, error: 'You are all-in' };

  const toCall = s.currentBet - p.currentBet;

  switch (action) {
    case 'fold':
      return { ok: true };
    case 'check':
      return toCall === 0
        ? { ok: true }
        : { ok: false, error: 'Cannot check facing a bet' };
    case 'call':
      return toCall > 0
        ? { ok: true }
        : { ok: false, error: 'Nothing to call' };
    case 'bet': {
      if (s.currentBet !== 0) return { ok: false, error: 'There is already a bet; raise instead' };
      if (amount == null) return { ok: false, error: 'Bet amount required' };
      const isAllIn = amount >= p.chips;
      if (!isAllIn && amount < s.bigBlind) return { ok: false, error: `Minimum bet is ${s.bigBlind}` };
      if (amount > p.chips) return { ok: false, error: 'Not enough chips' };
      return { ok: true };
    }
    case 'raise': {
      if (s.currentBet === 0) return { ok: false, error: 'Nothing to raise; bet instead' };
      if (amount == null) return { ok: false, error: 'Raise amount required' };
      const additional = amount - p.currentBet;
      if (additional > p.chips) return { ok: false, error: 'Not enough chips' };
      const isAllIn = additional >= p.chips;
      const raiseBy = amount - s.currentBet;
      if (raiseBy <= 0) return { ok: false, error: 'Raise must exceed current bet' };
      if (!isAllIn && raiseBy < s.minRaise) {
        return { ok: false, error: `Minimum raise is to ${s.currentBet + s.minRaise}` };
      }
      return { ok: true };
    }
    case 'all-in':
      return p.chips > 0 ? { ok: true } : { ok: false, error: 'No chips to push' };
    default:
      return { ok: false, error: 'Unknown action' };
  }
}

// ── Apply an action (immutable) ─────────────────────────────────────────────────
// Updates the acting player and table state and marks them as having acted.
// Does NOT advance the turn — call nextActor / isBettingRoundComplete after.
export function applyAction(
  s: BettingState,
  playerId: string,
  action: PlayerAction,
  amount?: number,
): ActionResult {
  const check = validateAction(s, playerId, action, amount);
  if (!check.ok) return { ok: false, error: check.error! };

  const next = cloneState(s);
  const p = next.players[playerId];

  const pay = (chipsIn: number) => {
    const paid = Math.min(chipsIn, p.chips);
    p.chips -= paid;
    p.currentBet += paid;
    p.totalBetThisHand += paid;
    next.pot += paid;
    if (p.chips === 0) p.isAllIn = true;
  };

  // A full bet/raise re-opens the action: it raises the minimum and forces
  // everyone who already acted to respond again. A short all-in (raise-by below
  // the minimum) does neither — players who already acted keep their turn done.
  const reopen = (raiseBy: number) => {
    if (raiseBy < next.minRaise) return;
    next.minRaise = raiseBy;
    for (const other of Object.values(next.players)) {
      if (other.playerId !== playerId && !other.hasFolded && !other.isAllIn) {
        other.hasActedThisRound = false;
      }
    }
  };

  switch (action) {
    case 'fold':
      p.hasFolded = true;
      break;
    case 'check':
      break;
    case 'call':
      pay(next.currentBet - p.currentBet);
      break;
    case 'bet': {
      const target = amount!;
      const raiseBy = target - next.currentBet;
      pay(target - p.currentBet);
      next.currentBet = p.currentBet;
      reopen(raiseBy);
      break;
    }
    case 'raise': {
      const target = amount!;
      const raiseBy = target - next.currentBet;
      pay(target - p.currentBet);
      next.currentBet = Math.max(next.currentBet, p.currentBet);
      reopen(raiseBy);
      break;
    }
    case 'all-in': {
      const target = p.currentBet + p.chips;
      const raiseBy = target - next.currentBet;
      pay(p.chips);
      if (p.currentBet > next.currentBet) {
        next.currentBet = p.currentBet;
        reopen(raiseBy);
      }
      break;
    }
  }

  p.hasActedThisRound = true;
  return { ok: true, state: next };
}

// Reset per-round state for the next street (flop/turn/river). Caller sets
// activePlayer to the first actor afterwards.
export function beginNextRound(s: BettingState): BettingState {
  const next = cloneState(s);
  next.currentBet = 0;
  next.minRaise = next.bigBlind;
  for (const p of Object.values(next.players)) {
    p.currentBet = 0;
    p.hasActedThisRound = false;
  }
  return next;
}

function cloneState(s: BettingState): BettingState {
  return {
    ...s,
    players: Object.fromEntries(
      Object.entries(s.players).map(([k, v]) => [k, { ...v }]),
    ),
  };
}
