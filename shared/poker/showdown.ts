// ─────────────────────────────────────────────────────────────────────────────
// showdown.ts — Pure pot settlement at showdown (Firebase-free).
//
// Given the built pots, each contender's hole cards, and the community cards,
// evaluate the best hand per eligible player and split each pot among the
// winners. Returns chip payouts plus a per-pot winner summary for display.
// ─────────────────────────────────────────────────────────────────────────────

import { SidePot, PotWinner, NetworkCard } from '../types/schema';
import { determineWinners } from './handEvaluator';
import { splitPot } from './pots';
import { makeNetworkCard } from './deck';

export type SettleResult = {
  payouts: Record<string, number>; // playerId -> chips won
  winnersByPot: PotWinner[];
};

export function settleShowdown(
  pots: SidePot[],
  holeCardsByPlayer: Record<string, number[]>,
  community: number[],
  seatOrderIds: string[], // for deterministic odd-chip distribution
  nameByPlayer: Record<string, string>,
): SettleResult {
  const payouts: Record<string, number> = {};
  const winnersByPot: PotWinner[] = [];
  const communityCards: NetworkCard[] = community.map(id =>
    makeNetworkCard(id, 'community', 'community'),
  );

  for (const pot of pots) {
    const eligible = pot.eligiblePlayers;
    if (eligible.length === 0) continue;

    let winners: string[];
    let handDescription = '';

    if (eligible.length === 1) {
      winners = [eligible[0]];
    } else {
      const hands: Record<string, NetworkCard[]> = {};
      for (const pid of eligible) {
        const hole = (holeCardsByPlayer[pid] ?? []).map(id =>
          makeNetworkCard(id, pid, 'hole'),
        );
        hands[pid] = [...hole, ...communityCards];
      }
      const res = determineWinners(hands);
      winners = res.winners;
      handDescription = res.evaluations[winners[0]]?.description ?? '';
    }

    const winnersSeatOrdered = seatOrderIds.filter(pid => winners.includes(pid));
    const split = splitPot(pot.amount, winnersSeatOrdered);
    for (const [pid, amt] of Object.entries(split)) {
      payouts[pid] = (payouts[pid] ?? 0) + amt;
    }

    winnersByPot.push({
      potAmount: pot.amount,
      winners: winnersSeatOrdered,
      winnerNames: winnersSeatOrdered.map(pid => nameByPlayer[pid] ?? pid),
      handDescription,
    });
  }

  return { payouts, winnersByPot };
}
