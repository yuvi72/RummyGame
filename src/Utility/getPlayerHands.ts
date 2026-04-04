import { RoomData } from '../Backend/schema'; 
import { NetworkCard } from '../Backend/useGameStarted';
import { playerId } from '../Screens/Playground';

export function getHandForPlayer(
  room: RoomData,
  playerId: playerId,
): NetworkCard[] {
  const map = room.players[playerId]?.handCards;
  return map ? Object.values(map).filter(Boolean) : [];
}
