// ─────────────────────────────────────────────────────────────────────────────
// handEvaluator.ts  —  Texas Hold'em Poker Hand Evaluator
//
// Evaluates the best 5-card hand from any combination of hole cards +
// community cards (up to 7 cards total).
//
// Usage:
//   const result = evaluateBestHand([...holeCards, ...communityCards]);
//   console.log(result.rank);        // e.g. HandRank.FullHouse
//   console.log(result.description); // e.g. "Full House, Aces over Kings"
//   compare(result1, result2) > 0    // result1 wins
// ─────────────────────────────────────────────────────────────────────────────

import { NetworkCard } from '../Backend/useGameStarted';

// ── Hand rank enum (higher = better) ─────────────────────────────────────────

export enum HandRank {
  HighCard      = 1,
  OnePair       = 2,
  TwoPair       = 3,
  ThreeOfAKind  = 4,
  Straight      = 5,
  Flush         = 6,
  FullHouse     = 7,
  FourOfAKind   = 8,
  StraightFlush = 9,
  RoyalFlush    = 10,
}

export const HAND_RANK_NAMES: Record<HandRank, string> = {
  [HandRank.HighCard]:      'High Card',
  [HandRank.OnePair]:       'One Pair',
  [HandRank.TwoPair]:       'Two Pair',
  [HandRank.ThreeOfAKind]:  'Three of a Kind',
  [HandRank.Straight]:      'Straight',
  [HandRank.Flush]:         'Flush',
  [HandRank.FullHouse]:     'Full House',
  [HandRank.FourOfAKind]:   'Four of a Kind',
  [HandRank.StraightFlush]: 'Straight Flush',
  [HandRank.RoyalFlush]:    'Royal Flush',
};

// ── Card value helpers ────────────────────────────────────────────────────────

/**
 * Maps NetworkCard.priority (1–13, ace = 1) to poker numeric value.
 * Ace is high (14) in poker; we handle low-ace straights separately.
 */
export function cardValue(priority: number): number {
  return priority === 1 ? 14 : priority;
}

/** Suit index from card id: id = suitIndex * 13 + rankIndex */
export function cardSuit(id: number): number {
  return Math.floor(id / 13);
}

/** Rank index 0–12 from card id */
export function cardRankIndex(id: number): number {
  return id % 13;
}

// ── Evaluated hand result ─────────────────────────────────────────────────────

export type HandResult = {
  rank: HandRank;
  description: string;
  /**
   * Tiebreaker array — compared lexicographically.
   * e.g. Full House Aces/Kings → [7, 14, 13]
   *      Two Pair Kings/Queens, Ace kicker → [3, 13, 12, 14]
   */
  tiebreakers: number[];
  /** The 5 best cards that make this hand */
  bestFive: NetworkCard[];
};

// ── Combination helper ────────────────────────────────────────────────────────

function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = combinations(rest, k - 1).map(c => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

// ── Five-card hand classifier ─────────────────────────────────────────────────

function classifyFive(five: NetworkCard[]): HandResult {
  // Sort descending by poker value
  const sorted = [...five].sort(
    (a, b) => cardValue(b.priority) - cardValue(a.priority),
  );

  const values = sorted.map(c => cardValue(c.priority));
  const suits  = sorted.map(c => cardSuit(c.id));

  const isFlush    = suits.every(s => s === suits[0]);
  const isStraight = checkStraight(values);

  // Group by value
  const freq = new Map<number, number>();
  values.forEach(v => freq.set(v, (freq.get(v) ?? 0) + 1));
  const groups = [...freq.entries()].sort(
    (a, b) => b[1] - a[1] || b[0] - a[0],   // sort by count desc, then value desc
  );
  const counts = groups.map(g => g[1]);
  const vals   = groups.map(g => g[0]);

  // ── Royal Flush ──
  if (isFlush && isStraight && values[0] === 14 && values[4] === 10) {
    return {
      rank: HandRank.RoyalFlush,
      description: 'Royal Flush',
      tiebreakers: [HandRank.RoyalFlush, 14],
      bestFive: sorted,
    };
  }

  // ── Straight Flush ──
  if (isFlush && isStraight) {
    const high = isStraight;   // returns the high card value
    return {
      rank: HandRank.StraightFlush,
      description: `Straight Flush, ${rankName(high as number)}-high`,
      tiebreakers: [HandRank.StraightFlush, high as number],
      bestFive: sorted,
    };
  }

  // ── Four of a Kind ──
  if (counts[0] === 4) {
    return {
      rank: HandRank.FourOfAKind,
      description: `Four of a Kind, ${rankName(vals[0])}s`,
      tiebreakers: [HandRank.FourOfAKind, vals[0], vals[1]],
      bestFive: sorted,
    };
  }

  // ── Full House ──
  if (counts[0] === 3 && counts[1] === 2) {
    return {
      rank: HandRank.FullHouse,
      description: `Full House, ${rankName(vals[0])}s over ${rankName(vals[1])}s`,
      tiebreakers: [HandRank.FullHouse, vals[0], vals[1]],
      bestFive: sorted,
    };
  }

  // ── Flush ──
  if (isFlush) {
    return {
      rank: HandRank.Flush,
      description: `Flush, ${rankName(values[0])}-high`,
      tiebreakers: [HandRank.Flush, ...values],
      bestFive: sorted,
    };
  }

  // ── Straight ──
  if (isStraight) {
    const high = isStraight as number;
    return {
      rank: HandRank.Straight,
      description: `Straight, ${rankName(high)}-high`,
      tiebreakers: [HandRank.Straight, high],
      bestFive: sorted,
    };
  }

  // ── Three of a Kind ──
  if (counts[0] === 3) {
    return {
      rank: HandRank.ThreeOfAKind,
      description: `Three of a Kind, ${rankName(vals[0])}s`,
      tiebreakers: [HandRank.ThreeOfAKind, vals[0], vals[1], vals[2]],
      bestFive: sorted,
    };
  }

  // ── Two Pair ──
  if (counts[0] === 2 && counts[1] === 2) {
    return {
      rank: HandRank.TwoPair,
      description: `Two Pair, ${rankName(vals[0])}s and ${rankName(vals[1])}s`,
      tiebreakers: [HandRank.TwoPair, vals[0], vals[1], vals[2]],
      bestFive: sorted,
    };
  }

  // ── One Pair ──
  if (counts[0] === 2) {
    return {
      rank: HandRank.OnePair,
      description: `One Pair, ${rankName(vals[0])}s`,
      tiebreakers: [HandRank.OnePair, vals[0], vals[1], vals[2], vals[3]],
      bestFive: sorted,
    };
  }

  // ── High Card ──
  return {
    rank: HandRank.HighCard,
    description: `High Card, ${rankName(values[0])}`,
    tiebreakers: [HandRank.HighCard, ...values],
    bestFive: sorted,
  };
}

// ── Straight check ────────────────────────────────────────────────────────────

/**
 * Returns the high card value if the 5 values form a straight, false otherwise.
 * Handles the wheel (A-2-3-4-5) where ace plays low.
 */
function checkStraight(values: number[]): number | false {
  const sorted = [...new Set(values)].sort((a, b) => b - a);
  if (sorted.length < 5) return false;

  // Normal straight
  if (sorted[0] - sorted[4] === 4) return sorted[0];

  // Wheel: A-2-3-4-5  (values = [14,5,4,3,2])
  if (
    sorted[0] === 14 &&
    sorted[1] === 5 &&
    sorted[2] === 4 &&
    sorted[3] === 3 &&
    sorted[4] === 2
  ) {
    return 5;   // 5-high straight
  }

  return false;
}

// ── Rank name helper ──────────────────────────────────────────────────────────

export function rankName(value: number): string {
  const names: Record<number, string> = {
    14: 'Ace',
    13: 'King',
    12: 'Queen',
    11: 'Jack',
    10: 'Ten',
    9: 'Nine',
    8: 'Eight',
    7: 'Seven',
    6: 'Six',
    5: 'Five',
    4: 'Four',
    3: 'Three',
    2: 'Two',
  };
  return names[value] ?? String(value);
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Evaluate the best 5-card hand from 2–7 cards.
 * Pass hole cards + whichever community cards are currently revealed.
 */
export function evaluateBestHand(cards: NetworkCard[]): HandResult {
  if (cards.length < 2) {
    throw new Error('Need at least 2 cards to evaluate a hand');
  }

  // If fewer than 5 cards (pre-flop / flop), evaluate what we have
  const pickCount = Math.min(5, cards.length);

  const allCombos = combinations(cards, pickCount);
  let best: HandResult | null = null;

  for (const combo of allCombos) {
    const result = classifyFive(combo);
    if (!best || compareHands(result, best) > 0) {
      best = result;
    }
  }

  return best!;
}

/**
 * Compare two hand results.
 * Returns positive if a > b, negative if a < b, 0 if equal (split pot).
 */
export function compareHands(a: HandResult, b: HandResult): number {
  for (let i = 0; i < Math.max(a.tiebreakers.length, b.tiebreakers.length); i++) {
    const av = a.tiebreakers[i] ?? 0;
    const bv = b.tiebreakers[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

/**
 * Given a map of playerID → their cards (hole + community),
 * returns the winning player IDs (array supports split pots).
 */
export function determineWinners(
  playerCards: Record<string, NetworkCard[]>,
): { winners: string[]; handResults: Record<string, HandResult> } {
  const handResults: Record<string, HandResult> = {};

  for (const [pid, cards] of Object.entries(playerCards)) {
    if (cards.length >= 2) {
      handResults[pid] = evaluateBestHand(cards);
    }
  }

  const players = Object.keys(handResults);
  if (players.length === 0) return { winners: [], handResults };

  let bestResult = handResults[players[0]];

  for (const pid of players.slice(1)) {
    const cmp = compareHands(handResults[pid], bestResult);
    if (cmp > 0) bestResult = handResults[pid];
  }

  const winners = players.filter(
    pid => compareHands(handResults[pid], bestResult) === 0,
  );

  return { winners, handResults };
}
