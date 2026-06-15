import { getRoomSnap } from "../../../../client/src/services/db.service";
import { RoomData } from "../../../../shared/types/schema";

export const JoinRoom = async (
  roomId: number,
  uid: string,
  username: string,
) => {
  const db = getDatabase();
  console.log('Joining room:', roomId);

  const roomData:RoomData|null = await getRoomSnap(roomId);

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

