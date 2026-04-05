// ─────────────────────────────────────────────────────────────────────────────
// useGameRoomSync.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • dealCardsHostOnly: deals 2 hole cards per player (was 5)
//   • Sets initial poker state: phase='pre-flop', pot=0, blinds, dealerIndex
//   • Posts small blind + big blind automatically on deal
//   • Sets communityCards as empty object (filled phase by phase)
//   • Sets currentBet = bigBlind, minRaise = bigBlind
//   • activePlayer = player after big blind (UTG — under the gun)
//   • Removed: PreviousCard, abandonedCards, turnLocks, cardSent  (rummy only)
//   • Kept: room sync, disconnect handling, bot execution, deck rebuild
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState } from 'react';
import { playerId } from '../Screens/Playground';
import { BlindsConfig, RoomData } from '../Backend/schema';
import { NetworkCard } from '../Backend/useGameStarted';
import {
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  set,
  update,
} from '@react-native-firebase/database';
import { useUser } from '../context/UserContext';
import { useDeck } from '../constants/cardTypes';
import { getApp } from '@react-native-firebase/app';
import Bot from '../Components/Bot';
import {
  CARDS_PER_PLAYER,
  DEFAULT_BIG_BLIND,
  DEFAULT_SMALL_BLIND,
  DEFAULT_STARTING_CHIPS,
} from 'src/constants/game';

type Params = {
  roomId: number;
  initialPlayersCount: number;
  blindsConfig?: BlindsConfig;
};

export default function useGameRoomSync({
  roomId,
  initialPlayersCount,
  blindsConfig,
}: Params) {
  const { user } = useUser();
  const cardDeck = useDeck();
  const db = getDatabase(getApp());

  const hasDealtRef = useRef(false);

  const [room, setRoom] = useState<RoomData | null>(null);
  const [playersCount, setPlayersCount] = useState(initialPlayersCount);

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

  // ── Shuffle helper ──────────────────────────────────────────────────────────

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
    if (room.hostUid !== user.uid) return; // only host deals

    // Guard: don't re-deal if any player already has hole cards

    const alreadyDealt = Object.values(room.players).some(p => {
      const hand = Object.values(p.handCards ?? {}).filter(Boolean);
      return hand.length > 0;
    });
    if (alreadyDealt) return;

    const blinds: BlindsConfig = blindsConfig ?? {
      smallBlind: DEFAULT_SMALL_BLIND,
      bigBlind: DEFAULT_BIG_BLIND,
    };

    const playerIds = Object.keys(room.players);
    const n = playerIds.length;

    const dealerIndex =
      room.dealerIndex !== undefined ? (room.dealerIndex + 1) % n : 0;

    const sbIndex = (dealerIndex + 1) % n; // small blind seat
    const bbIndex = (dealerIndex + 2) % n; // big blind seat
    const utgIndex = (dealerIndex + 3) % n; // first to act pre-flop

    const sbPlayerId = playerIds[sbIndex];
    const bbPlayerId = playerIds[bbIndex];
    const utgPlayerId = playerIds[utgIndex]; // or sbPlayer in heads-up

    // ── Shuffle deck & deal 2 hole cards per player ──
    const deckOrder = shuffle([...Array(52).keys()]);
    const hands: Record<string, Record<number, NetworkCard>> = {};

    playerIds.forEach(playerId => (hands[playerId] = {}));

    // Deal round-by-round (like a real dealer): card 1 to each, then card 2

    for (let round = 0; round < CARDS_PER_PLAYER; round++) {
      for (let seat = 0; seat < n; seat++) {
        const cardIndex = round * n + seat;
        const cardId = deckOrder[cardIndex];
        const owner = playerIds[seat];

        hands[owner][cardId] = {
          id: cardId,
          owner,
          state: 'hand',
          indexInHand: round,
          priority: cardDeck[cardId].priority,
        };
      }
    }

    const dealtCount = n * CARDS_PER_PLAYER;
    const remainingDeck = deckOrder.slice(dealtCount);

    // ── Build blind deductions ──

    const sbChips =
      (room.players[sbPlayerId]?.chips ?? DEFAULT_STARTING_CHIPS) -
      blinds.smallBlind;
    const bbChips =
      (room.players[bbPlayerId]?.chips ?? DEFAULT_STARTING_CHIPS) -
      blinds.bigBlind;

    // ── Compose Firebase update ──

    const updates: Record<string, any> = {};

    // Reset every player's poker state
    playerIds.forEach((pid, idx) => {
      updates[`players/${pid}/handCards`] = hands[pid];
      updates[`players/${pid}/hasFolded`] = false;
      updates[`players/${pid}/isAllIn`] = false;
      updates[`players/${pid}/hasActedThisRound`] = false;
      updates[`players/${pid}/totalBetThisHand`] = 0;
      updates[`players/${pid}/currentBet`] = 0;
      updates[`players/${pid}/seatIndex`] = idx;

      // Initialise chips if not set
      if (room.players[pid]?.chips === undefined) {
        updates[`players/${pid}/chips`] = DEFAULT_STARTING_CHIPS;
      }
    });

    // Post blinds
    updates[`players/${sbPlayerId}/chips`] = sbChips;
    updates[`players/${sbPlayerId}/currentBet`] = blinds.smallBlind;
    updates[`players/${sbPlayerId}/totalBetThisHand`] = blinds.smallBlind;
    updates[`players/${sbPlayerId}/hasActedThisRound`] = true;

    updates[`players/${bbPlayerId}/chips`] = bbChips;
    updates[`players/${bbPlayerId}/currentBet`] = blinds.bigBlind;
    updates[`players/${bbPlayerId}/totalBetThisHand`] = blinds.bigBlind;
    // BB has NOT acted yet — can still raise when action comes back around
    updates[`players/${bbPlayerId}/hasActedThisRound`] = false;

    // Room-level poker state
    updates.deck = { order: remainingDeck };
    updates.phase = 'pre-flop';
    updates.communityCards = {};
    updates.pot = blinds.smallBlind + blinds.bigBlind;
    updates.sidePots = null;
    updates.currentBet = blinds.bigBlind;
    updates.minRaise = blinds.bigBlind;
    updates.blinds = blinds;
    updates.dealerIndex = dealerIndex;
    updates.actionNumber = 0;

    // First to act pre-flop = UTG (player after big blind)
    // In heads-up, dealer/SB acts first pre-flop
    updates.activePlayer = n === 2 ? sbPlayerId : utgPlayerId;

    // Remove rummy-specific fields (clean slate)
    updates.PreviousCard = null;
    updates.abandonedCards = null;
    updates.turnLocks = null;
    updates.cardSent = null;
    updates.turnNumber = null;
    updates.result = null;

    try {
      await update(roomRef, updates);
      hasDealtRef.current = true;
      console.log('[Poker Deal] Cards dealt, blinds posted. Phase: pre-flop');
    } catch (err) {
      console.error('Poker [Deal] Failed:', err);
      hasDealtRef.current = false;
    }
  }

  // ── Room listener ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!roomId) return;

    const roomRef = ref(db, `room/${roomId}`);

    const unsubscribe = onValue(roomRef, snapshot => {
      const roomData: RoomData | null = snapshot.val();
      if (!roomData) return;

      const playerCount = roomData.players
        ? Object.keys(roomData.players).length
        : 0;

      const hasAnyHandCards = Object.values(roomData.players ?? {}).some(
        (player: any) => Object.keys(player?.handCards ?? {}).length > 0,
      );

      if (!hasAnyHandCards) {
        hasDealtRef.current = false;
      }

      // Host deals when room transitions to playing and no cards are out yet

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

      setRoom(roomData);
    });

    return () => unsubscribe();
  }, [roomId, user]);

  // ── Connection tracking ─────────────────────────────────────────────────────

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
  }, [roomId, myPlayerId]);

  // ── Disconnect / bot fallback ────────────────────────────────────────────────

  useEffect(() => {
    if (!room || !room.activePlayer || !room.players || !myPlayerId) return;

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

      if (myPlayerId === actingHostId) {
        const executeBotTurn = async () => {
          console.log(`[Bot] Host executing turn for: ${activePlayerId}`);

          try {
            await Bot(roomId, activePlayerId, cardDeck);
          } catch (error) {
            console.error('Bot turn failed', error);
          }
        };

        executeBotTurn();
      }
    }
  }, [room?.activePlayer, activePlayerDropped, myPlayerId, user?.uid]);

  return {
    room,
    myPlayerId,
    playersCount,
    setPlayersCount,
    joinedPlayers,
    totalPlayers,
    activePlayerDropped,
    /** Exposed for the host to manually trigger a re-deal (e.g. new hand) */
    dealCardsHostOnly: async () => {
      if (!room) return;
      await dealCardsHostOnly(room, ref(db, `room/${roomId}`));
    },
  };
}
