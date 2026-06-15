import {
  getDatabase,
  ref,
  runTransaction,
  update,
} from '@react-native-firebase/database';

import { getApp } from '@react-native-firebase/app';
import { getRoomSnap } from './db.service';
import Snackbar from 'react-native-snackbar';
import { NetworkCard, RoomData } from '../../../shared/types/schema';
import { Card } from 'src/hooks/useDeck';
import { getHandForPlayer } from '../../../shared/utils/getPlayerHands';
import { getNextHandIndex } from '../../../shared/utils/getNextHandIndex';


export const toggleReady = async (
  roomId: number,
  playerKey: string,
  value: boolean,
) => {
  const db = getDatabase();

  if (!roomId || !playerKey) {
    throw new Error('Invalid room Id or player');
  }

  await update(ref(db, `room/${roomId}/players/${playerKey}`), {
    ready: value,
  });
};

export const startGameIfAllReady = async (
  roomId: number,
  requesterId: string,
) => {
  const db = getDatabase();
  const roomRef = ref(db, `room/${roomId}`);

  await runTransaction(roomRef, currentRoom => {
    if (!currentRoom) return currentRoom;

    if (currentRoom.hostUid !== requesterId) {
      return currentRoom;
    }

    if (currentRoom.status !== 'waiting') {
      return currentRoom;
    }
    const players = currentRoom.players ?? {};

    const activePlayer = Object.values(players).filter(
      (p: any) => !p.dropped && p.connected,
    );

    if (activePlayer.length !== currentRoom.playerCount) {
      return currentRoom;
    }

    const allReady = activePlayer.every((p: any) => {
      const isHostPlayer = p.userId === currentRoom.hostUid;
      return isHostPlayer ? true : p.ready === true;
    });
    if (!allReady) {
      return currentRoom;
    }

    return {
      ...currentRoom,
      status: 'playing',
      turnNumber: 1,
      activePlayer: null,
    };
  });
};

export async function ReleaseOneMoreCard(
  room: RoomData,
  roomId: number,
  myPlayerId: string,
  cardDeck: Card[],
) {
  // const cardDeck = useDeck();
  const db = getDatabase(getApp());

  if (!room || !room.deck?.order || !room.activePlayer) {
    console.log('[Release] Room not ready');
    return;
  }

  if (room?.status === 'ended') return;

  if (!myPlayerId || !room.players[myPlayerId]) {
    console.log('[Release] Player not registered');
    return;
  }

  if (room.activePlayer !== myPlayerId) {
    console.log('[Release] Not your turn');
    return;
  }

  const handCards = getHandForPlayer(room, myPlayerId);
  const targetCardId = room.deck.order[0];

  if (targetCardId == null) {
    console.log('[Release] No cards left in deck');
    return;
  }

  const nextIndex = getNextHandIndex(handCards);

  const updates: Record<string, any> = {
    [`players/${myPlayerId}/handCards/${targetCardId}`]: {
      id: targetCardId,
      owner: myPlayerId,
      state: 'hand',
      indexInHand: nextIndex,
      priority: cardDeck[targetCardId].priority,
    },
    deck: {
      order: room.deck.order.slice(1),
    },
    cardSent: true,
    turnNumber: (room.turnNumber ?? 0) + 1,
  };

  await update(ref(db, `room/${roomId}`), updates);
}

export async function removeHighestCards(
  roomId: number,
  cardId: number,
  player: string,
) {
  const db = getDatabase(getApp());
  const room = await getRoomSnap(roomId);

  if (!room || !room.activePlayer) {
    console.log('room not ready');
    return;
  }
  if (room?.status === 'ended') {
    return;
  }

  const handMap = room.players[player]?.handCards;
  if (!handMap || !handMap[cardId]) {
    // Alert.alert('Invalid Move', 'This card does not belong to you');
    Snackbar.show({
      text: 'This card does not belong to you',
      duration: 2000,
      textColor: '#FFFFFF',
      backgroundColor: '#F59E0B',
    });

    return;
  }

  const handCards = Object.values(handMap).filter(Boolean);

  const currentTurn = room.turnNumber ?? 0;
  const lock = room.turnLocks?.[player];
  const isLocked = lock && currentTurn <= lock.untilTurn;
  const lockedId = isLocked ? lock.id : null;

  const clickedPriority = handMap[cardId]?.priority;
  if (clickedPriority == null) {
    return;
  }

  const samePriority = handCards.filter(c => c.priority === clickedPriority);
  if (samePriority.length === 0) {
    return;
  }

  const allSamePriority = samePriority.length === handCards.length;

  if (!allSamePriority && lockedId === cardId) {
    // Alert.alert(
    //   'Invalid Move',
    //   'You cannot send the card you just picked from previous.',
    // );
    Snackbar.show({
      text: 'You cannot send the card you just picked from previous.',
      duration: 2000,
      textColor: '#FFFFFF',
      backgroundColor: '#F59E0B',
    });
    return;
  }

  let newPrev: NetworkCard;
  let toCollect: NetworkCard[];

  if (allSamePriority && lockedId) {
    const availableToSend = samePriority.filter(c => c.id !== lockedId);

    if (availableToSend.length === 0) {
      // Alert.alert('Invalid Move', 'No valid cards to send.');
      Snackbar.show({
        text: 'No valid cards to send.',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    const userClickedValid = availableToSend.some(c => c.id === cardId);

    if (userClickedValid) {
      newPrev = handMap[cardId];
    } else {
      newPrev = availableToSend[0];
    }

    toCollect = samePriority.filter(
      c => c.id !== newPrev.id && c.id !== lockedId,
    );
  } else {
    newPrev = handMap[cardId];
    toCollect = samePriority.filter(c => c.id !== cardId);
  }

  if (
    isLocked &&
    !allSamePriority &&
    lock.blockedPriority === handMap[cardId]?.priority
  ) {
    // Alert.alert('Invalid Move', '.');
    Snackbar.show({
      text: 'You cannot send this priority level yet.',
      duration: 2000,
      textColor: '#FFFFFF',
      backgroundColor: '#F59E0B',
    });

    return;
  }

  const updates: Record<string, any> = {};

  const remainingHand = handCards.filter(
    c => c.id !== newPrev.id && !toCollect.some(tc => tc.id === c.id),
  );

  const didPlayerWin = remainingHand.length === 0;

  if (didPlayerWin) {
    updates.status = 'ended';
    updates.result = {
      winners: player,
      reason: 'empty-hand',
      endedAt: Date.now(),
    };

    updates.activePlayer = null;
  }

  if (room.PreviousCard) {
    updates[`abandonedCards/${room.PreviousCard.id}`] = {
      ...room.PreviousCard,
      state: 'collected',
      owner: 'unset',
      indexInHand: null,
    };
  }

  updates[`players/${player}/handCards/${newPrev.id}`] = null;

  toCollect.forEach(c => {
    updates[`players/${player}/handCards/${c.id}`] = null;
    updates[`abandonedCards/${c.id}`] = {
      ...handMap[c.id],
      state: 'collected',
      owner: 'unset',
      indexInHand: null,
    };
  });

  updates.PreviousCard = {
    ...newPrev,
    state: 'prevcard',
    owner: 'unset',
    indexInHand: null,
  };

  if (!didPlayerWin) {
    const players = Object.keys(room.players).sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
    );
    updates.activePlayer =
      players[(players.indexOf(player) + 1) % players.length];

    updates.cardSent = false;

    updates.turnNumber = currentTurn + 1;
  }

  remainingHand
    .sort((a, b) => (a.indexInHand ?? 0) - (b.indexInHand ?? 0))
    .forEach((c, i) => {
      updates[`players/${player}/handCards/${c.id}/indexInHand`] = i;
    });

  if (lock && currentTurn + 1 > lock.untilTurn) {
    updates[`turnLocks/${player}`] = null;
  }

  await update(ref(db, `room/${roomId}`), updates);
}
