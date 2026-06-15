// ─────────────────────────────────────────────────────────────────────────────
// handEvaluator.ts — Texas Hold'em hand evaluation (pure, Firebase-free)
//
// Used by both the client (display) and the Cloud Functions (authoritative
// showdown). Cards are identified by `id` (0-51) and carry a `priority`:
//   priority 1 = Ace, 2..10, 11 = Jack, 12 = Queen, 13 = King.
// Suit is derived from the id: suit = Math.floor(id / 13).
//
// Ranking value used internally treats Ace as high (14), except in the
// "wheel" straight (A-2-3-4-5) where it plays low (high card = 5).
// ─────────────────────────────────────────────────────────────────────────────

import { NetworkCard } from '../types/schema';
import { getCombinations } from '../utils/handEvaluator';

export enum HandRank {
  HighCard = 0,
  OnePair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export type HandEvaluation = {
  rank: HandRank;
  // [rank, ...ordered comparison values]. Index 0 is the rank; subsequent
  // entries are the primary/secondary values then kickers (all high-to-low).
  tiebreakers: number[];
  description: string;
};

// ── Card accessors ────────────────────────────────────────────────────────────
const suitOf = (card: NetworkCard): number => Math.floor(card.id / 13);

// Ace (priority 1) ranks high as 14; everything else maps to its priority.
const rankOf = (card: NetworkCard): number =>
  card.priority === 1 ? 14 : card.priority;

// ── Rank names (for human-readable descriptions) ────────────────────────────────
const RANK_SINGULAR: Record<number, string> = {
  2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven',
  8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace',
};
const RANK_PLURAL: Record<number, string> = {
  2: 'Twos', 3: 'Threes', 4: 'Fours', 5: 'Fives', 6: 'Sixes', 7: 'Sevens',
  8: 'Eights', 9: 'Nines', 10: 'Tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces',
};

// ── Straight detection ──────────────────────────────────────────────────────────
// Returns the straight's high card (5 for the wheel), or null if not a straight.
function straightHigh(uniqueRanksDesc: number[]): number | null {
  if (uniqueRanksDesc.length < 5) return null;

  // Standard run of 5 consecutive ranks.
  for (let i = 0; i + 4 < uniqueRanksDesc.length; i++) {
    if (uniqueRanksDesc[i] - uniqueRanksDesc[i + 4] === 4) {
      return uniqueRanksDesc[i];
    }
  }

  // Wheel: A-2-3-4-5 (Ace counts as low; high card is 5).
  const set = new Set(uniqueRanksDesc);
  if (set.has(14) && set.has(2) && set.has(3) && set.has(4) && set.has(5)) {
    return 5;
  }

  return null;
}

// ── Evaluate exactly 5 cards ────────────────────────────────────────────────────
function evaluate5(cards: NetworkCard[]): HandEvaluation {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const suits = cards.map(suitOf);
  const isFlush = suits.every(s => s === suits[0]);

  const uniqueDesc = Array.from(new Set(ranks)).sort((a, b) => b - a);
  const straightTop = straightHigh(uniqueDesc);

  // Group by rank → counts, sorted by (count desc, rank desc).
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = Array.from(counts.entries()).sort((a, b) =>
    b[1] - a[1] || b[0] - a[0],
  );
  const [g0, g1] = groups;

  const build = (rank: HandRank, values: number[], description: string): HandEvaluation => ({
    rank,
    tiebreakers: [rank, ...values],
    description,
  });

  // Straight flush / royal flush.
  if (isFlush && straightTop !== null) {
    if (straightTop === 14) {
      return build(HandRank.RoyalFlush, [14], 'Royal Flush');
    }
    return build(
      HandRank.StraightFlush,
      [straightTop],
      `Straight Flush, ${RANK_SINGULAR[straightTop]}-high`,
    );
  }

  // Four of a kind.
  if (g0[1] === 4) {
    const kicker = groups.find(g => g[1] === 1)![0];
    return build(
      HandRank.FourOfAKind,
      [g0[0], kicker],
      `Four of a Kind, ${RANK_PLURAL[g0[0]]}`,
    );
  }

  // Full house.
  if (g0[1] === 3 && g1 && g1[1] >= 2) {
    return build(
      HandRank.FullHouse,
      [g0[0], g1[0]],
      `${RANK_PLURAL[g0[0]]} over ${RANK_PLURAL[g1[0]]}`,
    );
  }

  // Flush.
  if (isFlush) {
    return build(HandRank.Flush, ranks, `Flush, ${RANK_SINGULAR[ranks[0]]}-high`);
  }

  // Straight.
  if (straightTop !== null) {
    return build(
      HandRank.Straight,
      [straightTop],
      `Straight, ${RANK_SINGULAR[straightTop]}-high`,
    );
  }

  // Three of a kind.
  if (g0[1] === 3) {
    const kickers = groups.filter(g => g[1] === 1).map(g => g[0]);
    return build(
      HandRank.ThreeOfAKind,
      [g0[0], ...kickers],
      `Three of a Kind, ${RANK_PLURAL[g0[0]]}`,
    );
  }

  // Two pair.
  if (g0[1] === 2 && g1 && g1[1] === 2) {
    const kicker = groups.find(g => g[1] === 1)![0];
    return build(
      HandRank.TwoPair,
      [g0[0], g1[0], kicker],
      `Two Pair, ${RANK_PLURAL[g0[0]]} and ${RANK_PLURAL[g1[0]]}`,
    );
  }

  // One pair.
  if (g0[1] === 2) {
    const kickers = groups.filter(g => g[1] === 1).map(g => g[0]);
    return build(
      HandRank.OnePair,
      [g0[0], ...kickers],
      `Pair of ${RANK_PLURAL[g0[0]]}`,
    );
  }

  // High card.
  return build(HandRank.HighCard, ranks, `${RANK_SINGULAR[ranks[0]]}-high`);
}

// ── Lexicographic comparison of two evaluations ─────────────────────────────────
export function compareHands(a: HandEvaluation, b: HandEvaluation): number {
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const av = a.tiebreakers[i] ?? 0;
    const bv = b.tiebreakers[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

// ── Best 5-card hand from 5, 6, or 7 cards ──────────────────────────────────────
export function evaluateBestHand(cards: NetworkCard[]): HandEvaluation {
  if (cards.length < 5) {
    throw new Error(`evaluateBestHand needs at least 5 cards, got ${cards.length}`);
  }
  if (cards.length === 5) return evaluate5(cards);

  let best: HandEvaluation | null = null;
  for (const combo of getCombinations(cards, 5)) {
    const evaluation = evaluate5(combo);
    if (best === null || compareHands(evaluation, best) > 0) {
      best = evaluation;
    }
  }
  return best!;
}

// ── Determine winner(s) across players (handles split pots) ──────────────────────
export function determineWinners(
  hands: Record<string, NetworkCard[]>,
): { winners: string[]; evaluations: Record<string, HandEvaluation> } {
  const evaluations: Record<string, HandEvaluation> = {};
  let winners: string[] = [];
  let best: HandEvaluation | null = null;

  for (const [playerId, cards] of Object.entries(hands)) {
    const evaluation = evaluateBestHand(cards);
    evaluations[playerId] = evaluation;

    if (best === null) {
      best = evaluation;
      winners = [playerId];
      continue;
    }

    const cmp = compareHands(evaluation, best);
    if (cmp > 0) {
      best = evaluation;
      winners = [playerId];
    } else if (cmp === 0) {
      winners.push(playerId);
    }
  }

  return { winners, evaluations };
}
