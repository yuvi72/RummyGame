// ──────────────────────────────────────────────────────────────────────────────
// Playground.tsx  (diff vs original: passes openRules + myPlayerId to scene)
// ──────────────────────────────────────────────────────────────────────────────
import { matchFont, SkImage, useImage } from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { SharedValue, useSharedValue, runOnJS } from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardMeta, CardState, useDeck, CARD_DECK_META } from '../constants/cardTypes';
import { RoomData } from '../Backend/schema';
import EndModal from '../Modals/EndModal';
import { useUser } from '../context/UserContext';
import { NetworkCard, useGameStarted } from '../Backend/useGameStarted';

import { getDatabase, ref, update, set } from '@react-native-firebase/database';
import { removeOpenRoom, upsertOpenRoom } from '../services/db.service';
import { getApp } from '@react-native-firebase/app';
import WaitingModal from '../Modals/WaitingModal';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../navigators/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import RulesModal from '../Modals/RulesModal';
import useCardLayout from '../hooks/useCardLayout';
import useCardAnimations from '../hooks/useCardAnimation';
import PlaygroundScene from '../Components/PlaygroundScene';
import useGameRoomSync from '../hooks/useGameRoomSync';
import useGameActions from '../hooks/useGameActions';
import useGameModals from '../hooks/useGameModals';
// import { toggleReady, startGameIfAllReady } from '../Backend/useGameActions';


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

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Playground'>;
type PlaygroundRouteProp = RouteProp<RootStackParamList, 'Playground'>;

export default function Playground() {
  const [roomId, setRoomId] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  const [myId, setMyId] = useState('');
  const [revealAllCards, setRevealAllCards] = useState(false);

  const route = useRoute<PlaygroundRouteProp>();
  const { roomid, playerCount } = route.params;

  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const cardDeck   = useDeck();
  const bg         = useImage(require('../../assets/poker-bg.png'));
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
    room ,
    myPlayerId,
    playersCount,
    setPlayersCount,
    joinedPlayers,
    totalPlayers,
  } = useGameRoomSync({ roomId, initialPlayersCount: playerCount });

  useEffect(() => {
    if (roomid && playerCount) {
      setRoomId(roomid);
      setPlayersCount(playerCount);
    }
  }, [roomid, playerCount]);

  const { user } = useUser();

  const playersOpenedCards = useSharedValue(0);
  // const isHost = room?.hostUid === user?.uid;

  const handleToggleReady = async (value: boolean) => {
    if (!room || !myPlayerId) return;

    try {
      await update(ref(db, `room/${roomId}/players/${myPlayerId}`), { ready: value });
    } catch (err) {
      console.log('Toggle ready failed:', err);
    }
  };

  const handleStartGame = async () => {
    if (!room || !user?.uid) return;

    try {
      const allReady = Object.values(room.players).every(p => p.ready);
      if (!allReady) throw new Error('Not all players are ready');
      await update(ref(db, `room/${roomId}`), { status: 'playing' });
      await removeOpenRoom(roomId);
    } catch (err: any) {
      console.log('Start game failed:', err.message);
    }
  };

  const layout = useCardLayout({
    width,
    height,
    insets,
    playersCount,
    myPlayerId,
    cardSize: { width: cardWidth, height: cardHeight },
  });

  const {
    waitingRoomVisible,
    rulesVisible,
    endGameVisible,
    quitGameVisible,
    winningPlayer,
    closeRules,
    openQuitGame,
    closeQuitGame,
    closeEndGame,
    openEndGame,
    resetAllModals,
    closeWaitingModal,
    // openRules is the new addition — expose it from the hook
    openRules,
  } = useGameModals({ room });

  const cards: CardData[] = useGameStarted(
    roomId,
    room?.status === 'playing',
    room?.players,
  );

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
      result.push({ id: room.PreviousCard.id, owner: 'unset', state: 'prevcard', indexInHand: null });
    }

    Object.values(room.abandonedCards ?? {})
      .filter(Boolean)
      .forEach(c => result.push({ id: c.id, owner: 'unset', state: 'collected', indexInHand: null }));

    room.deck?.order?.forEach(id =>
      result.push({ id, owner: 'unset', state: 'deck', indexInHand: null }),
    );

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
    Object.values(map).forEach(hand =>
      hand.sort((a, b) => (a.indexInHand ?? 0) - (b.indexInHand ?? 0)),
    );
    return map;
  }, [logicalCards]);

  const visualIndexMap = useMemo(() => {
    const map = new Map<number, number>();
    Object.values(orderedHands).forEach(hand => {
      hand.forEach((c, i) => map.set(c.id, i));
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

  const getHandForPlayer = (roomData: RoomData, pid: string): CardMeta[] => {
    const handCards = roomData.players[pid]?.handCards;
    if (!handCards) return [];
    return Object.values(handCards)
      .filter(Boolean)
      .map((c: any) => CARD_DECK_META[c.id])
      .filter((m): m is CardMeta => m != null);
  };

  const getWinner = (clickedPlayer: playerId): playerId | undefined => {
    if (!room) return;
    const scores = Object.keys(room.players).map(pid => {
      const hand = getHandForPlayer(room, pid);
      const score = hand.reduce((sum: number, c: CardMeta) => sum + c.priority, 0);
      return { playerId: pid, score };
    });
    const minScore = Math.min(...scores.map(s => s.score));
    const lowest = scores.filter(s => s.score === minScore);
    if (lowest.length > 1) return lowest.find(s => s.playerId !== clickedPlayer)?.playerId;
    const pId = lowest[0].playerId;
    return room.players[pId]?.userName;
  };

  const cardHitTest = (x: number, y: number, card: CardData) => {
    'worklet';
    const cx = card.x.value;
    const cy = card.y.value;
    return x >= cx && x <= cx + cardWidth && y >= cy && y <= cy + cardHeight;
  };

  useEffect(() => {
    if (!room || !user?.uid) return;
    const id = Object.entries(room.players ?? {}).find(
      ([_, player]) => player.userId === user.uid,
    )?.[0];
    if (id && id !== myId) setMyId(id);
  }, [room, user]);

  // useEffect(() => {
  //   if (revealAllCards && room?.status === 'ended') {
  //     const timer = setTimeout(() => {
  //       openEndGame();
  //     }, 1500);

  //     return () => clearTimeout(timer);
  //   }
  // }, [revealAllCards, room?.status]);

  let isGameActive = room?.status !== 'waiting';

  const { onTap } = useGameActions({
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
    isGamePlaying: room?.status === 'playing',
    setRevealAllCards,
  });

  const tapGesture = Gesture.Tap().onEnd((e) => {
    runOnJS(onTap)(e.x, e.y);
  });

  // ── Ready / start (waiting room)──────────────────────────────────────────
  // const handleToggleReady = async (value: boolean) => {
  //   if (!room || !myPlayerId) return;
  //   try { await toggleReady(room.roomId, myPlayerId, value); }
  //   catch (err) { console.log('Toggle ready failed:', err); }
  // };

  // const handleStartGame = async () => {
  //   if (!room || !user?.uid) return;
  //   try { await startGameIfAllReady(room.roomId, user.uid); }
  //   catch (err: any) { console.log('Start game failed:', err.message); }
  // };

  const resetAllCards = () => {
    cards.forEach(card => {
      card.state.value = 'deck';
      card.faceup.value = false;
      card.owner.value = 'unset';
      card.x.value = layout.deckPos.x;
      card.y.value = layout.deckPos.y;
    });
  };

  async function returnToMenu() {
    console.log('natigation to main menu is executing ');
    hasDealtRef.current = false;
    resetAllCards();
    resetAllModals();
    playersOpenedCards.value = 0;
    try {
      await set(ref(db, `room/${roomId}`), null);
      await removeOpenRoom(roomId);
    } catch (err) {
      console.log('returnToMenu cleanup error:', err);
    }
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }

  async function newGame() {
    if (!room?.players) return;

    closeEndGame();

    hasDealtRef.current = false;
    resetAllCards();
    playersOpenedCards.value = 0;
    setGameEnded(false);
    setRevealAllCards(false);

    const resetPlayers = Object.entries(room.players).reduce(
      (acc, [playerId, player]) => {
        acc[playerId] = {
          ...player,
          handCards: null,
          ready: false,
        };
        return acc;
      },
      {} as Record<string, any>,
    );

    await update(ref(db, `room/${roomId}`), {
      status: 'waiting',
      players: resetPlayers,
      activePlayer: null,
      turnNumber: null,
      PreviousCard: null,
      abandonedCards: null,
      turnLocks: null,
      deck: null,
      cardSent: null,
      result: null,
    });
    const remainingCount = Object.keys(resetPlayers).length;
    if (remainingCount < room.playerCount) {
      await upsertOpenRoom(roomId, remainingCount, room.playerCount);
    } else {
      await removeOpenRoom(roomId);
    }
  }

  async function handleResult() {
    closeEndGame();
    playersOpenedCards.value = 0;
    setRevealAllCards(true);
    setGameEnded(true);
  }

  async function handleCancel() {
    closeWaitingModal();
    if (!room?.players) return;
    playersOpenedCards.value = 0;
    const playerKey = myId || myPlayerId;
    await set(ref(db, `room/${roomId}/players/${playerKey}`), null);
    const remainingCount = Object.keys(room.players).filter(
      k => k !== playerKey,
    ).length;
    if (remainingCount === 0) {
      await removeOpenRoom(roomId);
    } else {
      await upsertOpenRoom(
        roomId,
        remainingCount,
        room.playerCount ?? totalPlayers,
      );
    }
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }

  return (
    <View style={{ width, height, backgroundColor: '#0f0f11' }}>
      {/* ── Modals ── */}
      {quitGameVisible && (
        <EndModal
          visible={quitGameVisible}
          heading="Quit Game"
          message="Are you sure you want to end the game?"
          button1="Cancel"
          button2="Quit"
          onClose={closeQuitGame}
          onProceed={async () => {
            if (!room || !myPlayerId) return;
            const winner = getWinner(myPlayerId);
            if (!winner) return;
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
            closeQuitGame();
          }}
        />
      )}

      {winningPlayer && (
        <EndModal
          visible={endGameVisible}
          player={winningPlayer}
          onClose={handleResult}
          onProceed={() => newGame()}
          mainMenu={returnToMenu}
          heading="Game Ended"
          message={
            room?.result?.reason === 'manual-end'
              ? `Game ended by ${room?.result?.endedBy} — ${winningPlayer} wins!`
              : `${winningPlayer} has won the game`
          }
          button1="Show"
          button2="New Game"
          button3="Return to Main Menu"
        />
      )}

      {rulesVisible && <RulesModal visible={rulesVisible} onClose={closeRules} />}

      {room && room.status === 'waiting' && !endGameVisible && (
        <WaitingModal
          visible={waitingRoomVisible}
          room={room}
          myPlayerId={myPlayerId}
          isHost={room.hostUid === user?.uid || null}
          onLeave={handleCancel}
          onToggleReady={handleToggleReady}
          onStartGame={handleStartGame}
        />
      )}

      {isGameActive && (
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
          showEndButton
          disableEndButton={room?.activePlayer !== myPlayerId}
          onEndGame={openQuitGame}
          onRules={openRules}        // ← NEW: wires up the Rules button
          myPlayerId={myPlayerId}    // ← NEW: enables the turn pill
        />
      )}
    </View>
  );
}