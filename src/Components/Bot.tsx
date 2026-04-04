import { StyleSheet, Text, View } from 'react-native';
import { playerId } from '../Screens/Playground';
import { NetworkCard } from '../Backend/useGameStarted';
import { removeHighestCards } from '../services/RemoveCard';
import { getRoomSnap } from '../services/db.service';
import { ReleaseOneMoreCard } from '../services/ReleaseDeckCard';
import { ReleasePrevCard } from '../services/ReleasePrevCard';
import { Card, useDeck } from '../constants/cardTypes';
import { RoomData } from '../Backend/schema';

export default async function Bot(
  roomId: number,
  playerId: playerId,
  deck: Card[],
) {
  console.log('bot working for player >>>>>>>>> ', playerId);

  const roomSnap:RoomData|null = await getRoomSnap(roomId);
  if (roomSnap === null) return;
  const map = roomSnap.players[playerId]?.handCards;
  const hand = map ? Object.values(map).filter(Boolean) : [];
  if (hand.length === 0) return;

  const prevCard = roomSnap.PreviousCard;

  const picking = hand.find(c => c.id === prevCard?.id);

  console.log('i will be calling the remove releasing function function');
  console.log(
    'currrently the value of the cardsent is as following ',
    roomSnap.cardSent,
  );

  if (!roomSnap.cardSent) {
    console.log('sending card>>>>>>>>>>>>>>>>>.', roomSnap.cardSent);
    if (picking) {
      await ReleasePrevCard(roomSnap, roomId, playerId);
    } else {
      await ReleaseOneMoreCard(roomSnap, roomId, playerId, deck);
    }
  }

  const highest = Math.max(...hand.map(c => c.priority));

  let removableCards: NetworkCard[] = hand.filter(
    card => card.priority === highest,
  );

  let remaining = hand.filter(c => c.priority !== highest);

  let pair: NetworkCard[] = [];
  let prevPair: NetworkCard[] = [];
  let prevSum = 0;
  for (let i = 0; i < hand.length - 1; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      if (hand[i].priority === hand[j].priority) {
        pair.push(hand[i]);
        pair.push(hand[j]);
      }
    }
    const tempSum = pair.reduce((acc, n) => acc + n.priority, 0);
    prevSum = prevPair.reduce((acc, n) => acc + n.priority, 0);

    if (prevSum < tempSum) {
      prevPair = [...pair];
    }
  }

  if (prevSum >= highest) {
    removableCards = [...prevPair];
    remaining = hand.filter(c => c.priority !== prevPair[0].priority);
  }

  if (removableCards.length === 0) return;

  console.log('i will be calling the remove highest function');
  await removeHighestCards(roomId, removableCards[0].id, playerId);
}

const styles = StyleSheet.create({});
