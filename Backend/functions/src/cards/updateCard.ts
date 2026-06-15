import { RoomData } from "../../../../shared/types/schema";
import { db } from "../../Firebase";

export async function UpdateCardData(
  roomId: number,
  cardId: number,
  owner: string,
  state: string,
  faceup: boolean,
  indexInHand: number,
) {
  const cardRef = ref(db, `room/${roomId}/cards/${cardId}`);

  await cardRef.update({
    owner,
    state,
    faceup,
    indexInHand,
  });
}

export async function UpdateRoomData(roomId: number, room: RoomData) {
  const roomRef = ref(db, `room/${roomId}`);
  await set(roomRef, room).finally(() => {
    return true;
  });
}