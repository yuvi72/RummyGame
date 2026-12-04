import { NetworkCard } from "./useGameStarted";

export type TurnLock = {
  id: number;
  blockedPriority: number;
  untilTurn: number;
};

export type RoomData = {
  status: 'waiting' | 'playing' | 'ended';
  roomId: number;
  playerCount: number;
  createdAt: string;

  players: Record<string, Player>; // p1, p2, p3...

  abandonedCards?: Record<string, NetworkCard>;
  deck?: {
    order: number[];
  };

  hostUid: string;
  activePlayer?: string;

  turnLocks?: Record<string, TurnLock>;

  turnNumber?: number;

  PreviousCard?: NetworkCard;

  cardSent?: boolean;

  result?: {
    winners: string;
    reason: 'empty-hand' | 'manual-end';
    endedAt: number;
    endedBy?: string;
  };
};

export type OpenRoomData = {
  roomId: number;
  playersJoined: number;
  totalPlayers: number;
  status: 'waiting';
};

export type Player = {
  userId: string;
  userName: string;
  connected: boolean;
  dropped: boolean;
  handCards: Record<number, NetworkCard>;
  ready: boolean;
};
