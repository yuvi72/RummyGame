import { CardState } from "../constants/cardTypes";


 // ── Poker phases ──────────────────────────────────────────────
 export type PokerPhase = 'pre-flop' | 'flop' | 'turn' | 'river' | 'showdown';
 
 // ── Player actions ────────────────────────────────────────────
 export type PlayerAction = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';

export type NetworkCard = {
  id: number;
  owner: string;
  state: CardState;
  // Rank source of truth for both poker & rummy: 1 = Ace, 2..10, 11 = J, 12 = Q, 13 = K.
  // Suit is derived from id (Math.floor(id / 13)).
  priority: number;
  // Position within a player's hand (Rummy); unused for poker hole/community cards.
  indexInHand?: number | null;
};

 export type SidePot = {
   amount: number;
   eligiblePlayers: string[];
 };

  // ── Hand evaluation result ────────────────────────────────────
 export type HandResult = {
   rank: number;        // 0=High Card ... 9=Royal Flush
   handName: string;
   bestFive: number[];  // 5 card IDs
   values: number[];    // tiebreaker comparison array
 };
 
  // ── Pot winner info (showdown display) ────────────────────────
 export type PotWinner = {
   potAmount: number;
   winners: string[];
   winnerNames: string[];
   handDescription: string;
 };

 // ── Player ────────────────────────────────────────────────────
 export type Player = {
   userId: string;
   userName: string;
   connected: boolean;
   dropped: boolean;
   ready: boolean;
   holeCards: number[];
   chips: number;
   currentBet: number;
   totalBetThisHand: number;
   hasFolded: boolean;
   isAllIn: boolean;
   hasActedThisRound?: boolean;
   lastAction?: PlayerAction;
   seatIndex: number;
 };
 
 // ── Room / Game State ─────────────────────────────────────────
 export type RoomData = {
   status: 'waiting' | 'playing' | 'ended';
   gameType?: 'rummy' | 'poker';
   roomId: number;
   playerCount: number;
   createdAt: string;
   hostUid: string;
   players: Record<string, Player>;
   deck?: { order: number[] };
   communityCards: number[];
   phase?: PokerPhase;
   pot: number;
   sidePots?: SidePot[];
   currentBet: number;
   minRaise: number;
   lastRaiseAmount: number;
   activePlayer?: string;
   turnDeadline?: number; // epoch ms; when the active player is auto-folded/checked
   dealerIndex: number;
   actionNumber: number;
   firstToAct?: string;
   blinds: {
     smallBlind: number;
     bigBlind: number;
   };
   result?: {
     winnersByPot: PotWinner[];
     reason: 'showdown' | 'all-folded' | 'manual-end';
     endedAt: number;
     endedBy?: string;
   };
 };