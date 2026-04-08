// ─────────────────────────────────────────────────────────────────────────────
// Playground.tsx  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Imports BettingPanel and ShowdownModal instead of rummy modals
//   • useGameActions now returns onFold/onCheck/onCall/onBet/onRaise/onAllIn
//   • tapGesture removed — poker actions are button-driven, not tap-on-card
//   • newGame() resets poker-specific fields (phase, communityCards, pot, etc.)
//   • getWinner() replaced — winner comes from room.result.winnersByPot
//   • CommunityCards area passed to PlaygroundScene via layout
// ─────────────────────────────────────────────────────────────────────────────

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
import { getApp } from '@react-native-firebase/app';
import WaitingModal from '../Modals/WaitingModal';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../navigators/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import RulesModal from '../Modals/RulesModal';
import EndModal from '../Modals/EndModal';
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
  const [roomId, setRoomId]               = useState(0);
  const [myId, setMyId]                   = useState('');
  const [revealAllCards, setRevealAllCards] = useState(false);

  const route = useRoute<PlaygroundRouteProp>();
  const { roomid, playerCount } = route.params;

  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const cardDeck   = useDeck();
  const bg         = useImage(require('../../assets/poker-bg.png'));
  const backCardImg = useImage(require('../../assets/cardBackground.png'));
  const table      = useImage(require('../../assets/table.png'));
  const userImage  = useImage(require('../../assets/user.png'));

  const cardWidth  = width * 0.1;
  const cardHeight = cardWidth * 1.2;
  const userSize   = 40;

  const hasDealtRef = useRef(false);
  const db          = getDatabase(getApp());
  const navigation  = useNavigation<NavigationProp>();

  const {
    room,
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
    const id = Object.entries(room.players ?? {}).find(
      ([_, player]) => player.userId === user.uid,
    )?.[0];
    if (id && id !== myId) setMyId(id);
  }, [room, user]);

    try {
      const allReady = Object.values(room.players).every(p => p.ready);
      if (!allReady) throw new Error('Not all players are ready');
      await update(ref(db, `room/${roomId}`), { status: 'playing' });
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

    // Community cards go to the board (state: 'show')
    const cc = room.communityCards;
    if (cc) {
      Object.values(cc.flop ?? []).forEach(c =>
        result.push({ id: c.id, owner: 'board', state: 'show', indexInHand: null }),
      );
      if (cc.turn) result.push({ id: cc.turn.id, owner: 'board', state: 'show', indexInHand: null });
      if (cc.river) result.push({ id: cc.river.id, owner: 'board', state: 'show', indexInHand: null });
    }

    room.deck?.order?.forEach(id =>
      result.push({ id, owner: 'unset', state: 'deck', indexInHand: null }),
    );

    return result;
  }, [room]);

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

  // ── Poker actions ─────────────────────────────────────────────────────────
  const { onFold, onCheck, onCall, onBet, onRaise, onAllIn } = useGameActions({
    room,
    roomId,
    myPlayerId,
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

  const handleStartGame = async () => {
    if (!room || !user?.uid) return;
    try { await startGameIfAllReady(room.roomId, user.uid); }
    catch (err: any) { console.log('Start game failed:', err.message); }
  };

  // ── Reset cards to deck ───────────────────────────────────────────────────
  const resetAllCards = () => {
    cards.forEach(card => {
      card.state.value   = 'deck';
      card.faceup.value  = false;
      card.owner.value   = 'unset';
      card.x.value       = layout.deckPos.x;
      card.y.value       = layout.deckPos.y;
    });
  };

  // ── New hand (poker reset) ────────────────────────────────────────────────
  async function newHand() {
    if (!room?.players) return;
    closeShowdown();
    hasDealtRef.current = false;
    resetAllCards();
    playersOpenedCards.value = 0;
    setRevealAllCards(false);

    const resetPlayers = Object.entries(room.players).reduce(
      (acc, [pid, player]) => {
        acc[pid] = {
          ...player,
          handCards:           null,
          ready:               false,
          hasFolded:           false,
          isAllIn:             false,
          hasActedThisRound:   false,
          currentBet:          0,
          totalBetThisHand:    0,
        };
        return acc;
      },
      {} as Record<string, any>,
    );

    await update(ref(db, `room/${roomId}`), {
      status:         'playing',
      players:        resetPlayers,
      phase:          null,
      communityCards: null,
      pot:            null,
      sidePots:       null,
      currentBet:     null,
      minRaise:       null,
      activePlayer:   null,
      actionNumber:   null,
      deck:           null,
      result:         null,
    });
  }

  // ── Return to menu ────────────────────────────────────────────────────────
  async function returnToMenu() {
    hasDealtRef.current = false;
    resetAllCards();
    resetAllModals();
    playersOpenedCards.value = 0;
    await set(ref(db, `room/${roomId}`), null);
    navigation.navigate('Home');
  }

  // ── Cancel waiting room ───────────────────────────────────────────────────
  async function handleCancel() {
    closeWaitingModal();
    if (!room?.players) return;
    playersOpenedCards.value = 0;
    await set(ref(db, `room/${roomId}/players/${myId}`), null);
    navigation.navigate('Home');
  }

  const defaultFont = matchFont({
    fontFamily: 'sans-serif',
    fontSize: 20,
    fontWeight: 'bold',
  });

  // Poker: no tap gesture needed — all actions are buttons
  const noopGesture = Gesture.Tap().onStart(() => {});

  const isGameActive = room?.status !== 'waiting';

  return (
    <View style={{ width, height, backgroundColor: '#0f0f11' }}>

      {winningPlayer && (
        <EndModal
          visible={endGameVisible}
          player={winningPlayer}
          onClose={handleResult}
          onProceed={() => newGame()}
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

      {/* ── Rules modal ─────────────────────────────────────────────── */}
      {rulesVisible && (
        <RulesModal visible={rulesVisible} onClose={closeRules} />
      )}

      {/* ── Quit game confirmation ───────────────────────────────────── */}
      {quitGameVisible && (
        <EndModal
          visible={quitGameVisible}
          heading="Quit Game"
          message="Are you sure you want to quit?"
          button1="Cancel"
          button2="Quit"
          onClose={closeQuitGame}
          onProceed={returnToMenu}
        />
      )}

      {/* ── Showdown result modal ────────────────────────────────────── */}
      {showdownVisible && room?.result && (
        <ShowdownModal
          visible={showdownVisible}
          room={room}
          onNewGame={newHand}
          onMainMenu={returnToMenu}
        />
      )}

      {/* ── Game canvas ─────────────────────────────────────────────── */}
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
          tapGesture={noopGesture}
          showEndButton={true}
          disableEndButton={room?.activePlayer !== myPlayerId}
          onEndGame={openQuitGame}
          onRules={openRules}
          myPlayerId={myPlayerId}
        />
      )}

      {/* ── Betting panel (only during active game, not in modals) ──── */}
      {isGameActive &&
        room?.status === 'playing' &&
        !showdownVisible &&
        !quitGameVisible &&
        myPlayerId &&
        room.players[myPlayerId] && (
          <BettingPanel
            room={room}
            myPlayerId={myPlayerId}
            onFold={onFold}
            onCheck={onCheck}
            onCall={onCall}
            onBet={onBet}
            onRaise={onRaise}
            onAllIn={onAllIn}
          />
        )}

    </View>
  );
}