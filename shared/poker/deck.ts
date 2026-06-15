// ─────────────────────────────────────────────────────────────────────────────
// deck.ts — Pure deck helpers for Texas Hold'em (Firebase-free).
//
// Cards are identified by id 0-51 using the CARD_DECK_META convention
// (suit = Math.floor(id / 13), rank = id % 13 + 2, Ace = 14 at id % 13 === 12).
// `priority` is the poker/rummy rank value: 1 = Ace, 2..10, 11 = J, 12 = Q, 13 = K.
// ─────────────────────────────────────────────────────────────────────────────

import { NetworkCard } from '../types/schema';
import { CardState } from '../constants/cardTypes';

export const DECK_IDS: number[] = Array.from({ length: 52 }, (_, i) => i);

// Map a card id to its poker `priority` (Ace = 1). Derived from the
// CARD_DECK_META rank (id % 13 + 2, where 14 is the Ace).
export function priorityOf(id: number): number {
  const rank = (id % 13) + 2; // 2..14, Ace = 14
  return rank === 14 ? 1 : rank;
}

export function suitOf(id: number): number {
  return Math.floor(id / 13);
}

// Fisher-Yates shuffle with an injectable RNG (default Math.random) so tests
// can deterministically seed the order.
export function shuffle(ids: number[], rng: () => number = Math.random): number[] {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeNetworkCard(
  id: number,
  owner: string,
  state: CardState,
): NetworkCard {
  return { id, owner, state, priority: priorityOf(id) };
}

// A freshly shuffled 52-card deck of ids.
export function freshShuffledDeck(rng: () => number = Math.random): number[] {
  return shuffle(DECK_IDS, rng);
}
