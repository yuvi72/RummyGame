import { useEffect, useMemo, useRef, useState } from 'react';
import { playerId } from '../Screens/Playground';
import { NetworkCard, RoomData } from '../../../shared/types/schema';
import {
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  set,
  update,
} from '@react-native-firebase/database';
import { useUser } from '../context/UserContext';
import { getApp } from '@react-native-firebase/app';
import Bot from '../Components/Bot';
import { useDeck } from './useDeck';

type Params = {
  roomId: number;
  initialPlayersCount: number;
};

export default function useGameRoomSync({
  roomId,
  initialPlayersCount,
}: Params) {
  const { user } = useUser();
  const cardDeck = useDeck();
  const db = getDatabase(getApp());

  const hasDealtRef = useRef(false);

  const [room, setRoom] = useState<RoomData | null>(null);
  const [playersCount, setPlayersCount] = useState(initialPlayersCount);
  // const [gameStarted, setGameStarted] = useState(false);

  const myPlayerId = useMemo<playerId | null>(() => {
    if (!room?.players || !user?.uid) return null;

    return (
      Object.entries(room.players).find(
        ([_, p]) => p.userId === user.uid,
      )?.[0] ?? null
    );
  }, [room, user]);

  const totalPlayers = room?.playerCount ?? playersCount;

  const joinedPlayers = useMemo(
    () => (room?.players ? Object.keys(room.players).length : 0),
    [room?.players],
  );

  const activePlayerDropped = room?.activePlayer
    ? room?.players?.[room.activePlayer]?.dropped
    : undefined;

  function shuffle<T>(array: T[]): T[] {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
  }

  async function dealCardsHostOnly(room: RoomData, roomRef: any) {
    if (!user?.uid) return;
    if (room.hostUid !== user.uid) return;

    const alreadyDealt = Object.values(room.players).some(p => {
      const hand = Object.values(p.handCards ?? {}).filter(Boolean);
      return hand.length > 0;
    });
    if (alreadyDealt) return;

    const players = Object.keys(room.players);
    const cardsPerPlayer = 5;

    const deckOrder = shuffle([...Array(52).keys()]);

    const hands: Record<string, Record<number, NetworkCard>> = {};

    players.forEach(p => (hands[p] = {}));

    deckOrder.slice(0, players.length * cardsPerPlayer).forEach((cardId, i) => {
      const owner = players[i % players.length];
      const indexInHand = Math.floor(i / players.length);

      hands[owner][cardId] = {
        id: cardId,
        owner,
        state: 'hand',
        indexInHand,
        priority: cardDeck[cardId].priority,
      };
    });

    const dealtIds = deckOrder.slice(0, players.length * cardsPerPlayer);
    const remainingDeck = deckOrder.filter(id => !dealtIds.includes(id));

    const updates: Record<string, any> = {};

    players.forEach(playerId => {
      updates[`players/${playerId}/handCards`] = hands[playerId];
    });

    updates.deck = { order: remainingDeck };
    updates.activePlayer = players[1];
    updates.turnNumber = 0;
    updates.PreviousCard = null;
    updates.abandonedCards = null;
    updates.turnLocks = null;

    try {
      await update(roomRef, updates);
      hasDealtRef.current = true;
      console.log('[Deal] Cards dealt successfully');
      // console.log('🚀 ~ dealCardsHostOnly ~ setGameStarted:', gameStarted);
    } catch (err) {
      console.error('[Deal] Failed:', err);
      hasDealtRef.current = false;
    }
  }

  useEffect(() => {
   if (!room?.abandonedCards || room.deck) return;


    const rebuildDeck = async () => {
      const cards = Object.values(room.abandonedCards || [])
        .filter((c): c is NetworkCard => c != null)
        .map(c => c.id);

      if (cards.length === 0) return;

      const deckRef = ref(db, `room/${roomId}/deck`);
      const abondnedCardsRef = ref(db, `room/${roomId}/abandonedCards`);

      await update(deckRef, {
        order: cards,
      });
      await set(abondnedCardsRef, null);
    };

    rebuildDeck();
  }, [db, room, roomId]);

  useEffect(() => {
    if (!roomId) return;

    console.log('i am listening');

    const roomRef = ref(db, `room/${roomId}`);

    const unsubscribe = onValue(roomRef, snapshot => {
      const roomData = snapshot.val();

      if (roomData) {
        const playerCount = roomData.players
          ? Object.keys(roomData.players).length
          : 0;

        const hasAnyHandCards = Object.values(roomData.players ?? {}).some(
          (player: any) => Object.keys(player?.handCards ?? {}).length > 0,
        );

        if (!hasAnyHandCards) {
          hasDealtRef.current = false;
        }

        if (
          roomData.status === 'playing' &&
          roomData.hostUid === user?.uid &&
          !hasAnyHandCards &&
          // !roomData.players.p1.handcards &&
          !hasDealtRef.current &&
          playerCount === roomData.playerCount
        ) {
          setPlayersCount(roomData.playerCount);
          console.log('Host initiating deal...');
          hasDealtRef.current = false;

          dealCardsHostOnly(roomData, roomRef);
        }

        // if (roomData?.players?.p1?.handCards && roomData?.deck) {
        //   setGameStarted(prev => (!prev ? true : prev));
        // }

        setRoom(roomData);
      }
    });

    return () => unsubscribe();
  }, [roomId, user]);

  useEffect(() => {
    if (!roomId || !myPlayerId) return;

    const infoRef = ref(db, '.info/connected');
    const playerRef = ref(db, `room/${roomId}/players/${myPlayerId}`);

    const unsubscribe = onValue(infoRef, snapshot => {
      if (snapshot.val() === true) {
        update(playerRef, {
          connected: true,
          dropped: false,
          lastSeen: Date.now(),
        });
      }
    });

    return unsubscribe;
  }, [roomId, myPlayerId, db]);

  useEffect(() => {
    if (!room || !room.activePlayer || !room.players || !myPlayerId) return;
    // Defensive: this Rummy bot autopilot must never run for poker rooms.
    // (Poker rooms route to PokerTable, which doesn't use this hook, but guard
    // anyway so a stray poker room loaded here can't trigger Rummy moves.)
    if (room.gameType === 'poker') return;

    const disconnectedRef = ref(
      db,
      `room/${roomId}/players/${myPlayerId}/dropped`,
    );
    onDisconnect(disconnectedRef).set(true);

    const activePlayerId = room.activePlayer;
    const activePlayer = room.players[activePlayerId];

    if (activePlayer?.dropped) {
      const onlinePlayers = Object.entries(room.players)
        .filter(([_, p]) => !p.dropped)
        .sort((a, b) => a[0].localeCompare(b[0]));

      if (onlinePlayers.length === 0) return;

      const actingHostId = onlinePlayers[0][0];
      console.log('🚀 ~ Playground ~ actingHostId:', actingHostId);

      console.log('🚀 ~ Playground ~ myPlayerId:', myPlayerId);
      if (myPlayerId === actingHostId) {
        const executeBotTurn = async () => {
          console.log(`[Bot] Host executing turn for: ${activePlayerId}`);

          try {
            console.log('bot is called');
            await Bot(roomId, activePlayerId, cardDeck);
          } catch (error) {
            console.error('Bot turn failed', error);
          }
        };

        executeBotTurn();
      }
    }
  }, [room, room.activePlayer, activePlayerDropped, myPlayerId, user.uid, db, roomId, cardDeck]);

  return {
    room,
    myPlayerId,
    // gameStarted,
    // setGameStarted,
    playersCount,
    setPlayersCount,
    joinedPlayers,
    totalPlayers,
    activePlayerDropped,
    dealCardsHostOnly: async () => {
      if (!room) return;
      await dealCardsHostOnly(room, ref(db, `room/${roomId}`));
    },
  };
}
