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
