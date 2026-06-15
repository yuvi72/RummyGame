import { CardData, LogicalCard, playerId } from '../Screens/Playground';
import { Gesture } from 'react-native-gesture-handler';
import { Alert } from 'react-native';
import { ReleaseOneMoreCard } from '../services/ReleaseDeckCard';
import { ReleasePrevCard } from '../services/ReleasePrevCard';
import { removeHighestCards } from '../services/RemoveCard';
import { RoomData } from '../../../shared/types/schema';
import Snackbar from 'react-native-snackbar';

type Params = {
  room: RoomData | null;
  roomId: number;
  myPlayerId: playerId | null;

  cards: CardData[];
  logicalCards: LogicalCard[];

  cardDeck: any;

  cardHitTest: (x: number, y: number, card: CardData) => boolean;

  navigation: any;

  gameEnded: boolean;
  openEndGame : ()=>void;
  isGamePlaying: boolean;
  setRevealAllCards: (v: boolean) => void;
};

export default function useGameActions({
  room,
  roomId,
  myPlayerId,
  cards,
  logicalCards,
  cardDeck,
  cardHitTest,
  navigation,
  gameEnded,
  openEndGame,
  isGamePlaying,
  setRevealAllCards,
}: Params) {
  const getLogicalCard = (id: number) => logicalCards.find(c => c.id === id);

  const onTap = async (x: number, y: number) => {
    if (gameEnded && room?.status === 'ended') {
      openEndGame()
      // setGameStarted(false);
      console.log("hello guys");
      setRevealAllCards(false);
      // navigation.navigate('Home');
    }

    if (room?.status === 'ended') return;

    const activePlayerId = room?.activePlayer;
    if (!activePlayerId) return;
    const activePlayer = room?.players[activePlayerId];
    if (activePlayer?.dropped) return;

    for (let i = cards.length - 1; i >= 0; i--) {
      const card = cards[i];

      if (!cardHitTest(x, y, card)) continue;

      const logical = getLogicalCard(card.meta.id);
      if (!logical) return;

      if (!room || !myPlayerId) return;

      if (logical.state === 'deck') {
        if (room.activePlayer !== myPlayerId) {
          Snackbar.show({
            text: 'Not your turn',
            duration: 2000,
            textColor: '#FFFFFF',
            backgroundColor: '#F59E0B',
          });
          return;
        }
        if (room?.cardSent) {
          console.log('[Release] One card already sent');
          return;
        }

        await ReleaseOneMoreCard(room, roomId, myPlayerId, cardDeck);
        return;
      }

      if (logical.state === 'prevcard') {
        if (room.activePlayer !== myPlayerId) {
          Snackbar.show({
            text: 'Not your turn',
            duration: 2000,
            textColor: '#FFFFFF',
            backgroundColor: '#F59E0B',
          });
          // Alert.alert('Not your turn');
          return;
        }
        if (room?.cardSent) {
          console.log('[ReleasePrev] One card already sent');
          return;
        }

        await ReleasePrevCard(room, roomId, myPlayerId);
        return;
      }

      if (logical.state === 'hand') {
        if (room.activePlayer !== myPlayerId) {
          Snackbar.show({
            text: 'Not your turn',
            duration: 2000,
            textColor: '#FFFFFF',
            backgroundColor: '#F59E0B',
          });
          return;
        }

        if (logical.owner !== myPlayerId) {
          // Alert.alert('This is not your card');
          Snackbar.show({
            text: 'This is not your card',
            duration: 2000,
            textColor: '#FFFFFF',
            backgroundColor: '#F59E0B',
          });
          return;
        }
        if (!room?.cardSent) {
          // console.log('[first take a card from deck or previous cards');
          Snackbar.show({
            text: 'first take a card from deck or previous cards',
            duration: 2000,
            textColor: '#FFFFFF',
            backgroundColor: '#F59E0B',
          });
          return;
        }

        await removeHighestCards(roomId, card.meta.id, myPlayerId);
        return;
      }

      return;
    }
  };

  return { onTap };
}
