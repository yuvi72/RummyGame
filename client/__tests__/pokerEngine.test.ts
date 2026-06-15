// ─────────────────────────────────────────────────────────────────────────────
// pokerEngine.test.ts — Unit tests for the pure poker engine (deck/pots/betting)
// ─────────────────────────────────────────────────────────────────────────────

import { priorityOf, suitOf, shuffle, DECK_IDS } from '../../shared/poker/deck';
import { buildPots, splitPot, Contribution } from '../../shared/poker/pots';
import {
  BettingState,
  BettingPlayer,
  applyAction,
  validateAction,
  isBettingRoundComplete,
  nextActor,
  callAmount,
} from '../../shared/poker/betting';
import { setupHand, SeatInput } from '../../shared/poker/handSetup';
import { settleShowdown } from '../../shared/poker/showdown';

// ── deck ────────────────────────────────────────────────────────────────────
describe('deck', () => {
  test('priorityOf maps Ace low (1) and faces correctly', () => {
    expect(priorityOf(0)).toBe(2); // id%13===0 -> rank 2
    expect(priorityOf(12)).toBe(1); // id%13===12 -> Ace -> priority 1
    expect(priorityOf(25)).toBe(1); // second-suit Ace
    expect(priorityOf(11)).toBe(13); // King
  });

  test('suitOf groups 13 ids per suit', () => {
    expect(suitOf(0)).toBe(0);
    expect(suitOf(12)).toBe(0);
    expect(suitOf(13)).toBe(1);
    expect(suitOf(51)).toBe(3);
  });

  test('shuffle is a permutation of all 52 ids', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const shuffled = shuffle(DECK_IDS, rng);
    expect(shuffled).toHaveLength(52);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(DECK_IDS);
    expect(shuffled).not.toEqual(DECK_IDS); // extremely likely reordered
  });
});

// ── pots ────────────────────────────────────────────────────────────────────
describe('pots', () => {
  const c = (playerId: string, totalBet: number, folded = false): Contribution => ({
    playerId,
    totalBet,
    folded,
  });

  test('no all-ins -> single main pot for all contributors', () => {
    const pots = buildPots([c('p1', 100), c('p2', 100), c('p3', 100)]);
    expect(pots).toHaveLength(1);
    expect(pots[0].amount).toBe(300);
    expect(pots[0].eligiblePlayers.sort()).toEqual(['p1', 'p2', 'p3']);
  });

  test('folded player funds the pot but is not eligible', () => {
    // p3 folded after putting in 50; p1/p2 each put in 100.
    const pots = buildPots([c('p1', 100), c('p2', 100), c('p3', 50, true)]);
    expect(pots).toHaveLength(1);
    expect(pots[0].amount).toBe(250); // 100 + 100 + 50
    expect(pots[0].eligiblePlayers.sort()).toEqual(['p1', 'p2']);
  });

  test('all-in creates a side pot', () => {
    // p1 all-in for 50; p2 and p3 each bet 200.
    const pots = buildPots([c('p1', 50), c('p2', 200), c('p3', 200)]);
    expect(pots).toHaveLength(2);
    // Main pot: 50 from each of 3.
    expect(pots[0].amount).toBe(150);
    expect(pots[0].eligiblePlayers.sort()).toEqual(['p1', 'p2', 'p3']);
    // Side pot: 150 extra from p2 and p3.
    expect(pots[1].amount).toBe(300);
    expect(pots[1].eligiblePlayers.sort()).toEqual(['p2', 'p3']);
  });

  test('splitPot distributes remainder deterministically', () => {
    expect(splitPot(300, ['p1', 'p2'])).toEqual({ p1: 150, p2: 150 });
    expect(splitPot(301, ['p1', 'p2'])).toEqual({ p1: 151, p2: 150 });
    expect(splitPot(100, ['p1', 'p2', 'p3'])).toEqual({ p1: 34, p2: 33, p3: 33 });
  });
});

// ── betting ─────────────────────────────────────────────────────────────────
function player(
  playerId: string,
  seatIndex: number,
  chips: number,
  overrides: Partial<BettingPlayer> = {},
): BettingPlayer {
  return {
    playerId,
    seatIndex,
    chips,
    currentBet: 0,
    totalBetThisHand: 0,
    hasFolded: false,
    isAllIn: false,
    hasActedThisRound: false,
    ...overrides,
  };
}

function freshState(): BettingState {
  return {
    players: {
      p0: player('p0', 0, 1000),
      p1: player('p1', 1, 1000),
      p2: player('p2', 2, 1000),
    },
    currentBet: 0,
    minRaise: 20,
    bigBlind: 20,
    pot: 0,
    activePlayer: 'p0',
  };
}

describe('betting — validation', () => {
  test('rejects acting out of turn', () => {
    const s = freshState();
    expect(validateAction(s, 'p1', 'check').ok).toBe(false);
  });

  test('cannot check facing a bet', () => {
    const s = freshState();
    s.currentBet = 20;
    expect(validateAction(s, 'p0', 'check').ok).toBe(false);
    expect(validateAction(s, 'p0', 'call').ok).toBe(true);
  });

  test('rejects a raise below the minimum', () => {
    const s = freshState();
    s.currentBet = 20;
    s.minRaise = 20;
    // raise-to 30 is only a raise-by 10 (< minRaise 20)
    expect(validateAction(s, 'p0', 'raise', 30).ok).toBe(false);
    expect(validateAction(s, 'p0', 'raise', 40).ok).toBe(true);
  });
});

describe('betting — round flow', () => {
  test('check / bet / call around the table completes the round', () => {
    let s = freshState();

    // p0 checks
    let r = applyAction(s, 'p0', 'check');
    expect(r.ok).toBe(true);
    s = (r as any).state;
    expect(isBettingRoundComplete(s)).toBe(false);
    s.activePlayer = nextActor(s, 'p0')!;
    expect(s.activePlayer).toBe('p1');

    // p1 bets 20
    r = applyAction(s, 'p1', 'bet', 20);
    s = (r as any).state;
    expect(s.currentBet).toBe(20);
    expect(s.pot).toBe(20);
    expect(isBettingRoundComplete(s)).toBe(false); // p0, p2 must respond
    s.activePlayer = nextActor(s, 'p1')!;
    expect(s.activePlayer).toBe('p2');

    // p2 calls 20
    r = applyAction(s, 'p2', 'call');
    s = (r as any).state;
    expect(s.players.p2.currentBet).toBe(20);
    s.activePlayer = nextActor(s, 'p2')!;
    expect(s.activePlayer).toBe('p0');

    // p0 calls 20 -> everyone matched and acted
    r = applyAction(s, 'p0', 'call');
    s = (r as any).state;
    expect(s.pot).toBe(60);
    expect(isBettingRoundComplete(s)).toBe(true);
  });

  test('all folding but one ends the round immediately', () => {
    let s = freshState();
    s.currentBet = 20;
    s.players.p0.currentBet = 20; // p0 opened
    s.players.p0.hasActedThisRound = true;
    s.activePlayer = 'p1';

    let r = applyAction(s, 'p1', 'fold');
    s = (r as any).state;
    s.activePlayer = nextActor(s, 'p1')!;
    expect(s.activePlayer).toBe('p2');

    r = applyAction(s, 'p2', 'fold');
    s = (r as any).state;
    expect(isBettingRoundComplete(s)).toBe(true); // only p0 remains
  });

  test('a raise re-opens the action for players who already acted', () => {
    let s = freshState();

    // p0 bets 20
    s = (applyAction(s, 'p0', 'bet', 20) as any).state;
    s.activePlayer = 'p1';
    // p1 calls 20
    s = (applyAction(s, 'p1', 'call') as any).state;
    expect(s.players.p1.hasActedThisRound).toBe(true);
    s.activePlayer = 'p2';
    // p2 raises to 60
    s = (applyAction(s, 'p2', 'raise', 60) as any).state;
    expect(s.currentBet).toBe(60);
    expect(s.minRaise).toBe(40);
    // p0 and p1 must act again
    expect(s.players.p0.hasActedThisRound).toBe(false);
    expect(s.players.p1.hasActedThisRound).toBe(false);
    expect(isBettingRoundComplete(s)).toBe(false);
  });

  test('call is capped at chips (call all-in for less)', () => {
    let s = freshState();
    s.players.p0.chips = 10;
    s.currentBet = 20;
    s.activePlayer = 'p0';
    const r = applyAction(s, 'p0', 'call');
    const ns = (r as any).state as BettingState;
    expect(ns.players.p0.chips).toBe(0);
    expect(ns.players.p0.isAllIn).toBe(true);
    expect(ns.players.p0.currentBet).toBe(10);
    expect(callAmount(s, 'p0')).toBe(10);
  });
});

// ── hand setup (deal / blinds / button) ───────────────────────────────────────
describe('setupHand', () => {
  const blinds = { smallBlind: 10, bigBlind: 20 };
  const seats = (n: number, chips = 1000): SeatInput[] =>
    Array.from({ length: n }, (_, i) => ({ playerId: `p${i}`, chips }));

  test('3-handed first hand: button at 0, SB/BB at 1/2, UTG acts first', () => {
    const s = setupHand(seats(3), blinds, undefined);
    expect(s.dealerIndex).toBe(0);
    expect(s.smallBlindSeat).toBe(1);
    expect(s.bigBlindSeat).toBe(2);
    expect(s.activePlayer).toBe('p0'); // left of BB wraps to seat 0
    expect(s.pot).toBe(30);
    expect(s.currentBet).toBe(20);
    expect(s.players.p1.currentBet).toBe(10); // SB
    expect(s.players.p2.currentBet).toBe(20); // BB
    expect(s.players.p1.chips).toBe(990);
    expect(s.players.p2.chips).toBe(980);
  });

  test('deals 2 unique hole cards each and reserves the rest', () => {
    const s = setupHand(seats(3), blinds, undefined);
    const all = Object.values(s.holeCards).flat();
    expect(all).toHaveLength(6);
    expect(new Set(all).size).toBe(6); // no duplicates
    expect(s.deckRemaining).toHaveLength(52 - 6);
    // hole cards and the remaining deck are disjoint and cover 52 ids
    expect(new Set([...all, ...s.deckRemaining]).size).toBe(52);
  });

  test('heads-up: dealer posts SB and acts first pre-flop', () => {
    const s = setupHand(seats(2), blinds, undefined);
    expect(s.dealerIndex).toBe(0);
    expect(s.smallBlindSeat).toBe(0);
    expect(s.bigBlindSeat).toBe(1);
    expect(s.activePlayer).toBe('p0');
    expect(s.pot).toBe(30);
  });

  test('button rotates on the next hand', () => {
    const s = setupHand(seats(3), blinds, 0);
    expect(s.dealerIndex).toBe(1);
    expect(s.smallBlindSeat).toBe(2);
    expect(s.bigBlindSeat).toBe(0);
  });

  test('short stack posts a partial blind and is all-in', () => {
    const custom: SeatInput[] = [
      { playerId: 'p0', chips: 1000 },
      { playerId: 'p1', chips: 5 }, // SB seat, only 5 chips
      { playerId: 'p2', chips: 1000 },
    ];
    const s = setupHand(custom, blinds, undefined);
    expect(s.players.p1.currentBet).toBe(5);
    expect(s.players.p1.chips).toBe(0);
    expect(s.players.p1.isAllIn).toBe(true);
    expect(s.pot).toBe(25); // 5 (partial SB) + 20 (BB)
  });
});

// ── showdown settlement ───────────────────────────────────────────────────────
describe('settleShowdown', () => {
  const names = { p1: 'A', p2: 'B' };

  test('best hand wins the whole pot', () => {
    // Community: clubs 2,3,4,5 (ids 0-3) + heart 6 (id 30).
    const community = [0, 1, 2, 3, 30];
    // p1: clubs 6,7 -> straight flush 2-6. p2: spades 3,4 -> a straight only.
    const hole = { p1: [4, 5], p2: [40, 41] };
    const pots = [{ amount: 200, eligiblePlayers: ['p1', 'p2'] }];

    const { payouts, winnersByPot } = settleShowdown(
      pots, hole, community, ['p1', 'p2'], names,
    );
    expect(payouts).toEqual({ p1: 200 });
    expect(winnersByPot[0].winners).toEqual(['p1']);
    expect(winnersByPot[0].handDescription).toContain('Straight Flush');
  });

  test('tie on the board splits the pot', () => {
    // Board is a straight flush in hearts (2-6); both players play the board.
    const community = [26, 27, 28, 29, 30];
    const hole = { p1: [0, 1], p2: [2, 3] };
    const pots = [{ amount: 200, eligiblePlayers: ['p1', 'p2'] }];

    const { payouts, winnersByPot } = settleShowdown(
      pots, hole, community, ['p1', 'p2'], names,
    );
    expect(payouts).toEqual({ p1: 100, p2: 100 });
    expect(winnersByPot[0].winners.sort()).toEqual(['p1', 'p2']);
  });
});
