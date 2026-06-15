// ─────────────────────────────────────────────────────────────────────────────
// handSetup.ts — Pure setup for a new poker hand (deal, blinds, dealer button).
//
// Firebase-free so it is unit-testable. The Cloud Function feeds in the seated
// players and persists the returned public state, the per-player hole cards
// (privately), and the remaining deck (privately).
// ─────────────────────────────────────────────────────────────────────────────

import { freshShuffledDeck } from './deck';

export type SeatInput = {
  playerId: string;
  chips: number;
};

export type PublicPlayerHandState = {
  seatIndex: number;
  chips: number;
  currentBet: number;
  totalBetThisHand: number;
  hasFolded: boolean;
  isAllIn: boolean;
  hasActedThisRound: boolean;
};

export type HandSetup = {
  players: Record<string, PublicPlayerHandState>;
  holeCards: Record<string, number[]>; // playerId -> 2 card ids (store privately)
  deckRemaining: number[]; // community + burn source (store privately)
  pot: number;
  currentBet: number;
  minRaise: number;
  dealerIndex: number;
  smallBlindSeat: number;
  bigBlindSeat: number;
  activePlayer: string;
  firstToAct: string;
  phase: 'pre-flop';
};

// `seatOrder[i]` sits at seatIndex i. `prevDealerIndex` is the previous hand's
// dealer (undefined for the first hand). Heads-up (2 players) uses the special
// rule where the dealer posts the small blind and acts first pre-flop.
export function setupHand(
  seatOrder: SeatInput[],
  blinds: { smallBlind: number; bigBlind: number },
  prevDealerIndex: number | undefined,
  rng: () => number = Math.random,
): HandSetup {
  const n = seatOrder.length;
  if (n < 2) throw new Error('Need at least 2 players to start a hand');

  const dealerIndex =
    prevDealerIndex === undefined ? 0 : (prevDealerIndex + 1) % n;

  const heads = n === 2;
  const smallBlindSeat = heads ? dealerIndex : (dealerIndex + 1) % n;
  const bigBlindSeat = heads ? (dealerIndex + 1) % n : (dealerIndex + 2) % n;

  // Init public state.
  const players: Record<string, PublicPlayerHandState> = {};
  seatOrder.forEach((seat, i) => {
    players[seat.playerId] = {
      seatIndex: i,
      chips: seat.chips,
      currentBet: 0,
      totalBetThisHand: 0,
      hasFolded: false,
      isAllIn: false,
      hasActedThisRound: false,
    };
  });

  // Deal two hole cards, one at a time, starting left of the dealer.
  const deck = freshShuffledDeck(rng);
  let cursor = 0;
  const holeCards: Record<string, number[]> = {};
  for (const seat of seatOrder) holeCards[seat.playerId] = [];
  for (let round = 0; round < 2; round++) {
    for (let step = 0; step < n; step++) {
      const seatIdx = (dealerIndex + 1 + step) % n;
      holeCards[seatOrder[seatIdx].playerId].push(deck[cursor++]);
    }
  }
  const deckRemaining = deck.slice(cursor);

  // Post blinds (capped at stack -> all-in for short stacks).
  const postBlind = (seatIdx: number, amount: number) => {
    const id = seatOrder[seatIdx].playerId;
    const p = players[id];
    const paid = Math.min(amount, p.chips);
    p.chips -= paid;
    p.currentBet = paid;
    p.totalBetThisHand = paid;
    if (p.chips === 0) p.isAllIn = true;
    return paid;
  };
  const sbPaid = postBlind(smallBlindSeat, blinds.smallBlind);
  const bbPaid = postBlind(bigBlindSeat, blinds.bigBlind);

  // First to act pre-flop is left of the big blind (heads-up: the dealer/SB).
  const firstSeat = (bigBlindSeat + 1) % n;
  const activePlayer = seatOrder[firstSeat].playerId;

  return {
    players,
    holeCards,
    deckRemaining,
    pot: sbPaid + bbPaid,
    currentBet: blinds.bigBlind,
    minRaise: blinds.bigBlind,
    dealerIndex,
    smallBlindSeat,
    bigBlindSeat,
    activePlayer,
    firstToAct: activePlayer,
    phase: 'pre-flop',
  };
}
