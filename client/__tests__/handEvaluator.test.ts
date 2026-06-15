// ─────────────────────────────────────────────────────────────────────────────
// handEvaluator.test.ts  —  Unit tests for the poker hand evaluator
//
// Run with:  npx jest src/poker/handEvaluator.test.ts
// ─────────────────────────────────────────────────────────────────────────────

import {
  evaluateBestHand,
  compareHands,
  determineWinners,
  HandRank,
} from '../../shared/poker/handEvaluator';
import { NetworkCard } from '../../shared/types/schema';

// ── Card factory ──────────────────────────────────────────────────────────────
// Card ID = suitIndex * 13 + rankIndex
// Suit: 0=club, 1=diamond, 2=heart, 3=spade
// Rank index: 0=ace(priority1), 1=two(2), ..., 12=king(13)

function makeCard(suitIndex: number, rankIndex: number): NetworkCard {
  const id = suitIndex * 13 + rankIndex;
  return {
    id,
    owner: 'test',
    state: 'hand',
    indexInHand: 0,
    priority: rankIndex + 1, // 1=ace, 2=two … 13=king
  };
}

// Helpers for readable card creation
const C = (rankIndex: number) => makeCard(0, rankIndex); // clubs
const D = (rankIndex: number) => makeCard(1, rankIndex); // diamonds
const H = (rankIndex: number) => makeCard(2, rankIndex); // hearts
const S = (rankIndex: number) => makeCard(3, rankIndex); // spades

// rank indexes: 0=A 1=2 2=3 3=4 4=5 5=6 6=7 7=8 8=9 9=10 10=J 11=Q 12=K

describe('evaluateBestHand', () => {
  test('Royal Flush', () => {
    // A K Q J 10 of spades
    const cards = [S(0), S(12), S(11), S(10), S(9)];
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.RoyalFlush);
  });

  test('Straight Flush — 9-high', () => {
    // 5 6 7 8 9 of hearts
    const cards = [H(4), H(5), H(6), H(7), H(8)];
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.StraightFlush);
    expect(result.tiebreakers[1]).toBe(9); // 9-high
  });

  test('Four of a Kind', () => {
    const cards = [C(0), D(0), H(0), S(0), C(12)]; // 4 aces + king
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.FourOfAKind);
  });

  test('Full House', () => {
    const cards = [C(0), D(0), H(0), S(12), C(12)]; // AAA KK
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.FullHouse);
    expect(result.description).toContain('Aces over Kings');
  });

  test('Flush', () => {
    const cards = [H(0), H(2), H(5), H(7), H(9)];
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.Flush);
  });

  test('Straight — A-high (Broadway)', () => {
    const cards = [C(0), D(9), H(10), S(11), C(12)]; // A T J Q K
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.Straight);
    expect(result.tiebreakers[1]).toBe(14); // ace-high
  });

  test('Straight — Wheel (A-2-3-4-5)', () => {
    const cards = [C(0), D(1), H(2), S(3), C(4)]; // A 2 3 4 5
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.Straight);
    expect(result.tiebreakers[1]).toBe(5); // 5-high
  });

  test('Three of a Kind', () => {
    const cards = [C(5), D(5), H(5), S(0), C(12)]; // 666 A K
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.ThreeOfAKind);
  });

  test('Two Pair', () => {
    const cards = [C(0), D(0), H(12), S(12), C(5)]; // AA KK 6
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.TwoPair);
  });

  test('One Pair', () => {
    const cards = [C(0), D(0), H(5), S(7), C(9)]; // AA 6 8 10
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.OnePair);
  });

  test('High Card', () => {
    const cards = [C(0), D(2), H(4), S(6), C(9)]; // A 3 5 7 10
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.HighCard);
  });

  test('Best 5 from 7 cards — picks Royal Flush', () => {
    // 7-card hand that contains a Royal Flush among the cards
    const cards = [
      S(0),
      S(9),
      S(10),
      S(11),
      S(12), // Royal Flush in spades
      C(1),
      H(2), // garbage
    ];
    const result = evaluateBestHand(cards);
    expect(result.rank).toBe(HandRank.RoyalFlush);
  });
});

describe('compareHands', () => {
  test('Flush beats Straight', () => {
    const flush = evaluateBestHand([H(0), H(2), H(5), H(7), H(9)]);
    const straight = evaluateBestHand([C(0), D(9), H(10), S(11), C(12)]);
    expect(compareHands(flush, straight)).toBeGreaterThan(0);
  });

  test('Higher pair beats lower pair', () => {
    const pairAces = evaluateBestHand([C(0), D(0), H(5), S(7), C(9)]);
    const pairTwos = evaluateBestHand([C(1), D(1), H(5), S(7), C(9)]);
    expect(compareHands(pairAces, pairTwos)).toBeGreaterThan(0);
  });

  test('Split pot — identical hands return 0', () => {
    const hand1 = evaluateBestHand([C(0), D(0), H(12), S(12), C(5)]);
    const hand2 = evaluateBestHand([S(0), H(0), S(12), H(12), D(5)]);
    expect(compareHands(hand1, hand2)).toBe(0);
  });
});

describe('determineWinners', () => {
  test('Single winner', () => {
    const { winners } = determineWinners({
      p1: [C(0), D(0), H(0), S(0), C(12)], // Four Aces
      p2: [C(5), D(5), H(5), S(12), C(11)], // Three 6s
    });
    expect(winners).toEqual(['p1']);
  });

  test('Split pot — two winners', () => {
    // Both players have the same flush (community dominates)
    const community = [H(0), H(2), H(5), H(7), H(9)];
    const { winners } = determineWinners({
      p1: [...community, C(1), D(3)],
      p2: [...community, S(1), D(4)],
    });
    // Both use the same 5-card flush from community
    expect(winners.length).toBe(2);
    expect(winners).toContain('p1');
    expect(winners).toContain('p2');
  });
});
