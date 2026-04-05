// ─────────────────────────────────────────────────────────────────────────────
// schema.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Added PokerPhase type  (pre-flop → flop → turn → river → showdown)
//   • Added communityCards, pot, sidePots, currentBet, minRaise, dealerIndex
//   • Added smallBlind / bigBlind config
//   • Player now has chips, currentBet, totalBetThisRound, hasFolded, isAllIn,
//     hasActedThisRound  instead of rummy-specific handCards shape
//   • result now carries winnersByPot (supports split pots)
//   • Kept: roomId, playerCount, hostUid, createdAt, status, players structure
//   • Removed: PreviousCard, abandonedCards, turnLocks, cardSent  (rummy only)
// ─────────────────────────────────────────────────────────────────────────────

import { NetworkCard } from './useGameStarted';

// ── Poker phases ─────────────────────────────────────────────────────────────

export type PokerPhase =
  | 'pre-flop'   // hole cards dealt, blinds posted, first betting round
  | 'flop'       // 3 community cards revealed, second betting round
  | 'turn'       // 4th community card revealed, third betting round
  | 'river'      // 5th community card revealed, final betting round
  | 'showdown';  // all remaining players reveal hands, winner determined

// ── Blind configuration ───────────────────────────────────────────────────────

export type BlindsConfig = {
  smallBlind: number;
  bigBlind: number;
  ante?: number;          // optional ante per player per hand
};

// ── Side pot (for all-in scenarios) ──────────────────────────────────────────

export type SidePot = {
  amount: number;
  eligiblePlayers: string[];   // player IDs eligible to win this pot
};

// ── Community cards on the board ─────────────────────────────────────────────

export type CommunityCards = {
  flop?: [NetworkCard, NetworkCard, NetworkCard];   // exactly 3 after flop
  turn?: NetworkCard;
  river?: NetworkCard;
};

// ── Per-player state ──────────────────────────────────────────────────────────

export type Player = {
  // identity (unchanged from rummy)
  userId: string;
  userName: string;
  connected: boolean;
  dropped: boolean;
  ready: boolean;

  // hole cards — exactly 2 in Texas Hold'em
  // key is the card id (number), same NetworkCard shape as rummy
  handCards: Record<number, NetworkCard>;

  // chip / betting state
  chips: number;                  // current chip stack
  currentBet: number;             // amount bet in the CURRENT betting round
  totalBetThisHand: number;       // total amount committed this hand (for side pots)

  // action flags
  hasFolded: boolean;
  isAllIn: boolean;
  hasActedThisRound: boolean;     // true once the player has checked/bet/called/raised/folded

  // seat position (0-based, set when joining)
  seatIndex: number;
};

// ── Game result ───────────────────────────────────────────────────────────────

export type PokerResult = {
  /** maps pot index → winner player IDs (array supports splits) */
  winnersByPot: Array<{
    potAmount: number;
    winners: string[];                  // player IDs
    winnerNames: string[];              // display names
    handDescription: string;           // e.g. "Full House, Aces over Kings"
  }>;
  reason: 'showdown' | 'all-folded' | 'manual-end';
  endedAt: number;
  endedBy?: string;                     // userName who triggered manual end
};

// ── Full room document (Firebase node: room/{roomId}) ────────────────────────

export type RoomData = {
  // ── room meta (unchanged) ──
  roomId: number;
  playerCount: number;                  // max seats (2–9)
  hostUid: string;
  createdAt: string;
  status: 'waiting' | 'playing' | 'ended';

  // ── player map (p1, p2 … p9) ──
  players: Record<string, Player>;

  // ── deck ──
  deck?: {
    order: number[];                    // remaining card IDs, top = index 0
  };

  // ── poker-specific ──
  phase?: PokerPhase;

  communityCards?: CommunityCards;      // board cards revealed so far

  pot?: number;                         // main pot total chips
  sidePots?: SidePot[];                 // filled only when ≥1 player is all-in

  currentBet?: number;                  // highest bet in the current round
  minRaise?: number;                    // minimum legal raise amount

  blinds?: BlindsConfig;

  /**
   * Index into the players array indicating the dealer button position.
   * Small blind = (dealerIndex + 1) % n
   * Big blind   = (dealerIndex + 2) % n
   */
  dealerIndex?: number;

  /**
   * Player ID whose turn it is to act RIGHT NOW.
   * Mirrors rummy's activePlayer for compatibility with existing UI hooks.
   */
  activePlayer?: string;

  /**
   * Sequential action counter — incremented on every player action.
   * Replaces rummy's turnNumber; used to detect stale writes.
   */
  actionNumber?: number;

  // ── round result (set when status → 'ended') ──
  result?: PokerResult;
};

// ── Convenience type guard ────────────────────────────────────────────────────

export function isPokerRoom(room: RoomData): boolean {
  return room.phase !== undefined || room.communityCards !== undefined;
}
