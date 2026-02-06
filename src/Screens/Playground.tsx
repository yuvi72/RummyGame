import { matchFont, SkImage, useImage } from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, useWindowDimensions, View } from 'react-native';
import { SharedValue, useSharedValue } from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardMeta, CardState, useDeck } from '../constants/cardTypes';
import EndModal from '../Modals/EndModal';
import { useUser } from '../context/UserContext';
import { NetworkCard, useGameStarted } from '../Backend/useGameStarted';

import { getDatabase, ref, update, set } from '@react-native-firebase/database';
import { getApp } from '@react-native-firebase/app';
import WaitingModal from '../Modals/WaitingModal';
import { removeHighestCards } from '../services/RemoveCard';
import { ReleaseOneMoreCard } from '../services/ReleaseDeckCard';
import { ReleasePrevCard } from '../services/ReleasePrevCard';
import { getHandForPlayer } from '../Utility/getPlayerHands';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../navigators/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import RulesModal from '../Modals/RulesModal';
import useCardLayout from '../hooks/useCardLayout';
import useCardAnimations from '../hooks/useCardAnimation';
import PlaygroundScene from '../Components/PlaygroundScene';
import useGameRoomSync from '../hooks/useGameRoomSync';

export type CardData = {
  meta: CardMeta;
  x: SharedValue<number>;
  y: SharedValue<number>;
  state: SharedValue<CardState>;
  faceup: SharedValue<boolean>;
  owner: SharedValue<string>;

  indexInHand: SharedValue<number | null>;

  cardFaceImg: SkImage | null;
  playerTarget: SharedValue<{ x: number; y: number }>;
  handTarget: SharedValue<{ x: number; y: number }>;
  showTarget: SharedValue<{ x: number; y: number }>;
};

export type playerId = string;

export type LogicalCard = {
  id: number;
  owner: playerId;
  state: CardState;
  indexInHand: number | null;
};

type NavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Playground'
>;

type PlaygroundRouteProp = RouteProp<RootStackParamList, 'Playground'>;

export default function Playground() {
  const [winningPlayer, setWinningPlayer] = useState<playerId>();

  const [showModal, setShowModal] = useState(false);
  const [WaitingRoomModal, setWaitingRoomModal] = useState(false);
  const [rulesModal, setRulesModal] = useState(false);
  const [roomId, setRoomId] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  const [myId, setMyId] = useState('');
  const [showQuitModal, setShowQuitModal] = useState(false);

  const [revealAllCards, setRevealAllCards] = useState(false);

  const route = useRoute<PlaygroundRouteProp>();

  const { roomid, playerCount } = route.params;

  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const cardDeck = useDeck();

  const bg = useImage(require('../../assets/poker-bg.png'));
  const backCardImg = useImage(require('../../assets/cardBackground.png'));
  const table = useImage(require('../../assets/table.png'));
  const userImage = useImage(require('../../assets/user.png'));

  const cardWidth = width * 0.1;
  const cardHeight = cardWidth * 1.2;

  const userSize = 40;

  const hasDealtRef = useRef(false);

  const db = getDatabase(getApp());
  const navigation = useNavigation<NavigationProp>();

  const {
    room,
    myPlayerId,
    gameStarted,
    setGameStarted,
    playersCount,
    setPlayersCount,
    joinedPlayers,
    totalPlayers,
  } = useGameRoomSync({
    roomId,
    initialPlayersCount: playerCount,
  });

  useEffect(() => {
    console.log('i am updating roomid');
    if (roomid && playerCount) {
      setRoomId(roomid);
      setPlayersCount(playerCount);

      console.log('roomid nd player count updated');
    }
  }, [roomid, playerCount]);

  useEffect(() => {
    if (room?.status === 'waiting') {
      setWaitingRoomModal(true);
    }
    if (room?.status === 'playing') {
      setGameStarted(true);
      setRulesModal(true);
      setWaitingRoomModal(false);
    } else if (room?.status !== 'ended') return;

    const winners = room.result?.winners;
    console.log('🚀 ~ Playground ~ winners:', winners);
    if (!winners?.length) return;
    setWinningPlayer(winners);
    setShowModal(true);
  }, [room?.status]);

  const { user } = useUser();

  const playersOpenedCards = useSharedValue(0);

  const layout = useCardLayout({
    width,
    height,
    insets,
    playersCount,
    myPlayerId,
    cardSize: { width: cardWidth, height: cardHeight },
  });

  let cards: CardData[] = useGameStarted(roomId, gameStarted, room?.players);

  const logicalCards = useMemo<LogicalCard[]>(() => {
    if (!room) return [];

    const result: LogicalCard[] = [];

    Object.entries(room.players ?? {})
      .filter(Boolean)
      .forEach(([pid, player]) => {
        Object.values(player.handCards ?? {})
          .filter((c): c is NetworkCard => c != null)
          .forEach(c => {
            result.push({
              id: c.id,
              owner: pid,
              state: 'hand',
              indexInHand: c.indexInHand ?? null,
            });
          });
      });

    if (room.PreviousCard) {
      result.push({
        id: room.PreviousCard.id,
        owner: 'unset',
        state: 'prevcard',
        indexInHand: null,
      });
    }

    Object.values(room.abandonedCards ?? {})
      .filter(Boolean)
      .forEach(c => {
        result.push({
          id: c.id,
          owner: 'unset',
          state: 'collected',
          indexInHand: null,
        });
      });

    room.deck?.order?.forEach(id => {
      result.push({
        id,
        owner: 'unset',
        state: 'deck',
        indexInHand: null,
      });
    });

    return result;
  }, [room]);

  const defaultFont = matchFont({
    fontFamily: 'sans-serif',
    fontSize: 20,
    fontWeight: 'bold',
  });

  const orderedHands = useMemo(() => {
    const map: Record<string, LogicalCard[]> = {};

    logicalCards.forEach(c => {
      if (c.state !== 'hand') return;

      if (!map[c.owner]) map[c.owner] = [];
      map[c.owner].push(c);
    });

    Object.values(map).forEach(hand => {
      hand.sort((a, b) => {
        const ai = a.indexInHand ?? 0;
        const bi = b.indexInHand ?? 0;
        return ai - bi;
      });
    });

    return map;
  }, [logicalCards]);

  const visualIndexMap = useMemo(() => {
    const map = new Map<number, number>();

    Object.values(orderedHands).forEach(hand => {
      hand.forEach((c, i) => {
        map.set(c.id, i);
      });
    });

    return map;
  }, [orderedHands]);

  useCardAnimations({
    cards,
    logicalCards,
    orderedHands,
    layout,
    myPlayerId,
    revealAllCards,
    room,
  });

  const getWinner = (clickedPlayer: playerId): playerId | undefined => {
    if (!room) return;

    const scores = Object.keys(room.players).map(playerId => {
      const hand = getHandForPlayer(room, playerId);
      const score = hand.reduce((sum, c) => sum + c.priority, 0);
      return { playerId, score };
    });

    const minScore = Math.min(...scores.map(s => s.score));
    const lowest = scores.filter(s => s.score === minScore);

    if (lowest.length > 1) {
      const winner = lowest.find(s => s.playerId !== clickedPlayer);
      return winner?.playerId;
    }

    const pId = lowest[0].playerId;
    const winnerName = room.players[pId]?.userName;
    return winnerName;
  };

  const cardHitTest = (x: number, y: number, card: CardData) => {
    'worklet';
    const cx = card.x.value;
    const cy = card.y.value;
    const isHit =
      x >= cx && x <= cx + cardWidth && y >= cy && y <= cy + cardHeight;

    if (isHit) {
      console.log(
        `Hit detected on card: ${card.meta.id} at state: ${card.state.value}`,
      );
    }
    return isHit;
  };

  useEffect(() => {
    console.log('revealAllCards : >>>>>>> ', revealAllCards);
  }, [revealAllCards]);

  useEffect(() => {
    if (!room || !user?.uid) return;

    const id = Object.entries(room.players ?? {}).find(
      ([_, player]) => player.userId === user.uid,
    )?.[0];

    if (id && id !== myId) {
      setMyId(id);
    }
  }, [room, user]);

  const getLogicalCard = (id: number) => logicalCards.find(c => c.id === id);

  const tapGesture = Gesture.Tap()
    .maxDuration(250)
    .runOnJS(true)
    .onStart(async event => {
      if (gameEnded && room?.status === 'ended') {
        setGameStarted(false);
        setRevealAllCards(false);
        navigation.navigate('Home');
      }

      if (room?.status === 'ended') return;

      const activePlayerId = room?.activePlayer;
      if (!activePlayerId) return;
      const activePlayer = room?.players[activePlayerId];
      if (activePlayer?.dropped) return;

      for (let i = cards.length - 1; i >= 0; i--) {
        const card = cards[i];

        if (!cardHitTest(event.x, event.y, card)) continue;

        const logical = getLogicalCard(card.meta.id);
        if (!logical) return;

        if (!room || !myPlayerId) return;

        if (logical.state === 'deck') {
          if (room.activePlayer !== myPlayerId) {
            Alert.alert('Not your turn');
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
            Alert.alert('Not your turn');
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
            Alert.alert('Not your turn');
            return;
          }

          if (logical.owner !== myPlayerId) {
            Alert.alert('This is not your card');
            return;
          }
          if (!room?.cardSent) {
            console.log('[first take a card from deck or previous ards');
            return;
          }

          await removeHighestCards(roomId, card.meta.id, myPlayerId);
          return;
        }

        return;
      }
    });

  const resetAllCards = () => {
    cards.forEach(card => {
      card.state.value = 'deck';
      card.faceup.value = false;
      card.owner.value = 'unset';

      card.x.value = layout.deckPos.x;
      card.y.value = layout.deckPos.y;
    });
  };

  async function newGame() {
    hasDealtRef.current = false;
    resetAllCards();

    setRevealAllCards(false);
    setWinningPlayer(undefined);
    setShowModal(false);
    setGameEnded(false);
    setWaitingRoomModal(false);

    playersOpenedCards.value = 0;
    await set(ref(db, `room/${roomId}`), null);
    setGameStarted(false);
    navigation.navigate('Home');
  }

  async function handleResult() {
    setShowModal(false);
    playersOpenedCards.value = 0;
    console.log(revealAllCards);
    setRevealAllCards(true);
    console.log('ater>>>>>>>>>>>>>>', revealAllCards);
    setGameEnded(true);
  }
  async function handleCancel() {
    setWaitingRoomModal(false);
    if (!room?.players) return;

    playersOpenedCards.value = 0;
    await set(ref(db, `room/${roomId}/players/${myId}`), null);
    navigation.navigate('Home');
  }
  return (
    <View style={{ width: width, height: height, backgroundColor: '#1e1e1e' }}>
      {showQuitModal && (
        <EndModal
          visible={showQuitModal}
          heading="Quit Game"
          message="Are you sure you want to end the game?"
          button1="Cancel"
          button2="Quit"
          onClose={() => setShowQuitModal(false)}
          onProceed={async () => {
            if (!room || !myPlayerId) {
              console.log('room or player id does not exist');
              return;
            }

            const winner = getWinner(myPlayerId);
            if (!winner) {
              console.log('no winner');
              return;
            }

            const endedByName = room.players[myPlayerId]?.userName;

            await update(ref(db, `room/${roomId}`), {
              status: 'ended',
              activePlayer: null,
              result: {
                winners: winner,
                reason: 'manual-end',
                endedAt: Date.now(),
                endedBy: endedByName,
              },
            });

            setShowQuitModal(false);
          }}
        />
      )}
      {winningPlayer && (
        <EndModal
          visible={showModal}
          player={winningPlayer}
          onClose={() => handleResult()}
          onProceed={() => newGame()}
          heading={'Game Ended'}
          message={
            room?.result?.reason === 'manual-end'
              ? `Game ended by ${room?.result?.endedBy}  and ${winningPlayer} has won the game`
              : `${winningPlayer} has won the game`
          }
          button1="Show"
          button2="New Game"
        />
      )}

      {rulesModal && (
        <RulesModal visible={rulesModal} onClose={() => setRulesModal(false)} />
      )}

      {!gameStarted ? (
        <WaitingModal
          visible={WaitingRoomModal}
          onClose={handleCancel}
          heading={'Join Room'}
          button1="Cancel"
          playerCount={totalPlayers}
          joinedPlayers={joinedPlayers}
        />
      ) : (
        <PlaygroundScene
          width={width}
          height={height}
          bg={bg}
          table={table}
          userImage={userImage}
          backCardImg={backCardImg}
          cards={cards}
          room={room}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          userSize={userSize}
          layout={layout}
          visualIndexMap={visualIndexMap}
          defaultFont={defaultFont}
          tapGesture={tapGesture}
          showEndButton={gameStarted}
          disableEndButton={room?.activePlayer !== myId}
          onEndGame={() => setShowQuitModal(true)}
        />
      )}
    </View>
  );
}
