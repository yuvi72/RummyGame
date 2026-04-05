// ─────────────────────────────────────────────────────────────────────────────
// constants/game.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • CARDS_PER_PLAYER: 5 → 2  (hole cards only)
//   • Added COMMUNITY_CARD_COUNT, POKER phases, DEFAULT_CHIPS, blind constants
//   • Kept animation constants (still used by card dealing)
// ─────────────────────────────────────────────────────────────────────────────

export const DECK_SIZE = 52;

// ── Card counts ───────────────────────────────────────────────────────────────

/** Each player receives exactly 2 hole cards in Texas Hold'em */
export const CARDS_PER_PLAYER = 2;

/** Max community cards dealt to the board (flop=3, turn=4, river=5) */
export const COMMUNITY_CARD_COUNT = 5;

/** Cards dealt on the flop */
export const FLOP_COUNT = 3;

/** Total community cards after the turn */
export const TURN_TOTAL = 4;

/** Total community cards after the river */
export const RIVER_TOTAL = 5;

// ── Player limits ─────────────────────────────────────────────────────────────

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 9;


// ── Starting stack / blinds ───────────────────────────────────────────────────

export const DEFAULT_STARTING_CHIPS = 1000;
export const DEFAULT_SMALL_BLIND    = 10;
export const DEFAULT_BIG_BLIND      = 20;
export const DEFAULT_MIN_RAISE      = DEFAULT_BIG_BLIND;   // min raise = 1 big blind

// ── Poker phases (mirrors PokerPhase type in schema.ts) ──────────────────────

export const POKER_PHASES = [
  'pre-flop',
  'flop',
  'turn',
  'river',
  'showdown',
] as const;


export type PokerPhaseConst = typeof POKER_PHASES[number];

/** How many community cards are visible at each phase */
export const COMMUNITY_CARDS_AT_PHASE: Record<PokerPhaseConst, number> = {
  'pre-flop': 0,
  'flop':     3,
  'turn':     4,
  'river':    5,
  'showdown': 5,
};

// ── Turn timer ────────────────────────────────────────────────────────────────

/** Milliseconds a player has to act before auto-fold */
export const TURN_TIMEOUT_MS = 30_000;

// ── UI ────────────────────────────────────────────────────────────────────────

export const USER_AVATAR_SIZE = 40;

export const DEFAULT_FONT_CONFIG = {
  fontFamily: 'sans-serif',
  fontSize: 20,
  fontWeight: 'bold',
};

// ── Animations (unchanged) ────────────────────────────────────────────────────

export const DEAL_ANIMATION = {
  duration: 500,
  delayStep: 120,
};

export const MOVE_ANIMATION = {
  duration: 800,
};

export const EASING_OUT = 'exp';

export type Positions = {
  x: number;
  y: number;
};