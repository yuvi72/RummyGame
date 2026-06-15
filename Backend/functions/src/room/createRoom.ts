import { getRoomSnap, UpdateRoomData } from "../../../../client/src/services/db.service";
import { RoomData } from "../../../../shared/types/schema";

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
    return true;
  } catch (error) {
    console.error('createRoom error:', error);
    return false;
  }
}
