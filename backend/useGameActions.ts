import { getDatabase, ref, runTransaction, update } from "@react-native-firebase/database";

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
