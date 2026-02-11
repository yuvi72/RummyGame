import {
  getDatabase,
  ref,
  runTransaction,
  update,
} from '@react-native-firebase/database';
import { database } from '../context/Firebase';
import { getRoomSnap, UpdateRoomData } from '../services/db.service';
import { NetworkCard } from './useGameStarted';
import { Alert } from 'react-native';
import Snackbar from 'react-native-snackbar';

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

export type Player = {
  userId: string;
  userName: string;
  connected: boolean;
  dropped: boolean;
  handCards: Record<number, NetworkCard>;
  ready: boolean;
};

const currentTimeString = new Date().toLocaleTimeString();

const room1 = {
  // roomId: 123456,
  createdAt: currentTimeString,
  status: 'waiting',
  // cards: [],
};

export async function createRoom(
  uid: string,
  roomId: number,
  playersCount: number,
): Promise<boolean> {
  const roomObj: RoomData = {
    roomId,
    playerCount: playersCount,
    hostUid: uid,
    createdAt: currentTimeString,
    status: 'waiting',
    players: {},
  };

  try {
    const roomData = await getRoomSnap(roomId);

    if (roomData !== null) {
      // Alert.alert('');
      Snackbar.show({
        text: 'Room already exist',
        duration: 2000,
        textColor: 'white',
        backgroundColor: 'rgba(156, 25, 25, 1)',
      });
      return false;
    }
    await UpdateRoomData(roomId, roomObj);
    return true;
  } catch (error) {
    console.error('createRoom error:', error);
    return false;
  }
}

export const JoinRoom = async (
  roomId: number,
  uid: string,
  username: string,
) => {
  const db = getDatabase();
  console.log('Joining room:', roomId);

  const roomData = await getRoomSnap(roomId);

  if (roomData === null) {
    // console.error('Room does not exist');
    Snackbar.show({
      text: 'Room does not exist',
      duration: 2000,
      textColor: 'white',
      backgroundColor: 'rgba(156, 25, 25, 1)',
    });
    return {
      gameStart: false,
      playerCount: 0,
    };
  }

  const players = roomData.players ?? {};

  const existingEntry = Object.entries(players).find(
    ([_, p]) => p.userId === uid,
  );

  if (existingEntry) {
    console.log('user already joined');
    return {
      gameStart: true,
      playerCount: roomData.playerCount,
    };
  }

  if (Object.keys(players).length >= roomData.playerCount) {
    console.log('room already filled');

    throw new Error('Room is full');
  }

  const nextIndex = Object.keys(players).length + 1;
  const position = `p${nextIndex}`;

  const updatedPlayers = {
    ...players,
    [position]: {
      userId: uid,
      userName: username,
      connected: true,
      dropped: false,
      ready: true,
    },
  };

  const isNowFull = Object.keys(updatedPlayers).length === roomData.playerCount;
  const newStatus = isNowFull ? 'playing' : roomData.status;

  const roomRef = ref(db, `room/${roomId}`);

  try {
    await update(roomRef, {
      players: updatedPlayers,
      status: newStatus,
    });
    return {
      gameStart: true,
      playerCount: roomData.playerCount,
    };
  } catch (error) {
    console.log('🚀 ~ JoinRoom ~ error:', error);

    return {
      gameStart: false,
      playerCount: 0,
    };
  }
};
export const JoinRoomBot = async (roomId: number) => {
  const db = getDatabase();
  console.log('Joining room:', roomId);

  const roomData = await getRoomSnap(roomId);

  if (roomData === null) {
    // console.error('Room does not exist');
    Snackbar.show({
      text: 'Room does not exist',
      duration: 2000,
      textColor: 'white',
      backgroundColor: 'rgba(156, 25, 25, 1)',
    });
    return {
      gameStart: false,
      playerCount: 0,
    };
  }

  const players = roomData.players ?? {};

  const nextIndex = Object.keys(players).length + 1;
  const position = `p${nextIndex}`;

  const updatedPlayers = {
    ...players,
    [position]: {
      userId: 99999,
      userName: 'Bot',
      connected: false,
      dropped: true,
    },
  };

  const isNowFull = Object.keys(updatedPlayers).length === roomData.playerCount;
  const newStatus = isNowFull ? 'playing' : roomData.status;

  const roomRef = ref(db, `room/${roomId}`);

  try {
    await update(roomRef, {
      players: updatedPlayers,
      status: newStatus,
    });
    return {
      gameStart: true,
      playerCount: roomData.playerCount,
    };
  } catch (error) {
    console.log('🚀 ~ JoinRoom ~ error:', error);

    return {
      gameStart: false,
      playerCount: 0,
    };
  }
};

export const toggleReady = async (
  roomId: number,
  playerKey: string,
  value: boolean,
) => {
  const db = getDatabase();

  if (!roomId || !playerKey) {
    throw new Error('Invalid room Id or player');
  }

  await update(ref(db, `room/${roomId}/players/${playerKey}`), {
    ready: value,
  });
};

export const startGameIfAllReady = async (
  roomId: number,
  requesterId: string,
) => {
  const db = getDatabase();
  const roomRef = ref(db, `room/${roomId}`);

  await runTransaction(roomRef, currentRoom => {
    if (!currentRoom) return currentRoom;

    if (currentRoom.hostUid !== requesterId) {
      return currentRoom;
    }

    if (currentRoom.status !== 'waiting') {
      return currentRoom;
    }
    const players = currentRoom.players ?? {};

    const activePlayer = Object.values(players).filter(
      (p: any) => !p.dropped && p.connected,
    );

    if (activePlayer.length !== currentRoom.playerCount) {
      return currentRoom;
    }

    const allReady = activePlayer.every((p: any) => {
      const isHostPlayer = p.userId === currentRoom.hostUid;
      return isHostPlayer ? true : p.ready === true;
    });
    if (!allReady) {
      return currentRoom;
    }

    return {
      ...currentRoom,
      status: 'playing',
      turnNumber: 1,
      activePlayer: null,
    };
  });
};
