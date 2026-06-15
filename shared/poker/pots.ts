// ─────────────────────────────────────────────────────────────────────────────
// pots.ts — Main pot + side pot construction (pure, Firebase-free).
//
// Side pots arise when players go all-in for different amounts. The standard
// algorithm slices total contributions into "levels": each level forms a pot
// funded by every player who contributed at least up to that level. Folded
// players still contribute their chips but are not eligible to win.
// ─────────────────────────────────────────────────────────────────────────────

import { SidePot } from '../types/schema';

export type Contribution = {
  playerId: string;
  totalBet: number; // total chips this player put in across the whole hand
  folded: boolean;
};

// Build the ordered list of pots (main pot first, then side pots) from each
// player's total contribution this hand.
export function buildPots(contributions: Contribution[]): SidePot[] {
  const positive = contributions.filter(c => c.totalBet > 0);
  if (positive.length === 0) return [];

  const levels = Array.from(new Set(positive.map(c => c.totalBet))).sort(
    (a, b) => a - b,
  );

  const pots: SidePot[] = [];
  let prev = 0;

  for (const level of levels) {
    const contributorsAtLevel = positive.filter(c => c.totalBet >= level);
    const amount = (level - prev) * contributorsAtLevel.length;
    const eligiblePlayers = contributorsAtLevel
      .filter(c => !c.folded)
      .map(c => c.playerId);

    if (amount > 0) {
      const last = pots[pots.length - 1];
      // Merge with the previous pot when the eligible set is identical
      // (keeps the pot list minimal, e.g. no all-ins → a single main pot).
      if (last && sameMembers(last.eligiblePlayers, eligiblePlayers)) {
        last.amount += amount;
      } else {
        pots.push({ amount, eligiblePlayers });
      }
    }
    prev = level;
  }

  return pots;
}

function sameMembers(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every(x => setA.has(x));
}

// Split a single pot's chips among tied winners. Distributes the indivisible
// remainder deterministically to the earliest seats (by the given order) so the
// total always reconciles to the pot amount.
export function splitPot(amount: number, winnersInSeatOrder: string[]): Record<string, number> {
  const payouts: Record<string, number> = {};
  if (winnersInSeatOrder.length === 0) return payouts;

  const base = Math.floor(amount / winnersInSeatOrder.length);
  let remainder = amount - base * winnersInSeatOrder.length;

  for (const playerId of winnersInSeatOrder) {
    payouts[playerId] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return payouts;
}
