import { NetworkCard, RoomData } from '../types/schema'; 

export function getHandForPlayer(
  room: RoomData,
  playerId: string,
): NetworkCard[] {
  const map = room.players[playerId]?.handCards;
  return map ? Object.values(map).filter(Boolean) : [];
}
