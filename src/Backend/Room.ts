import {
  getDatabase,
  ref,
  runTransaction,
  update,
} from '@react-native-firebase/database';
import {
  getRoomSnap,
  removeOpenRoom,
  UpdateRoomData,
  upsertOpenRoom,
} from '../services/db.service';
import Snackbar from 'react-native-snackbar';
import { RoomData } from './schema';


const currentTimeString = new Date().toLocaleTimeString();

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
    const roomData:RoomData|null = await getRoomSnap(roomId);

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
    await upsertOpenRoom(roomId, 0, playersCount);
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

  const roomData:RoomData|null = await getRoomSnap(roomId);

  if (roomData === null) {
    await removeOpenRoom(roomId);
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
    if (isNowFull || newStatus !== 'waiting') {
      await removeOpenRoom(roomId);
    } else {
      await upsertOpenRoom(
        roomId,
        Object.keys(updatedPlayers).length,
        roomData.playerCount,
      );
    }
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
    await removeOpenRoom(roomId);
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
    if (isNowFull || newStatus !== 'waiting') {
      await removeOpenRoom(roomId);
    } else {
      await upsertOpenRoom(
        roomId,
        Object.keys(updatedPlayers).length,
        roomData.playerCount,
      );
    }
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

