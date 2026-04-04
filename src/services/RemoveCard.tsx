import { Alert } from 'react-native';
import React from 'react';
import { playerId } from '../Screens/Playground';
import { RoomData } from '../Backend/schema'; 
import { NetworkCard } from '../Backend/useGameStarted';
import { getDatabase, ref, update } from '@react-native-firebase/database';
import { getApp } from '@react-native-firebase/app';
import { getRoomSnap } from './db.service';
import Snackbar from 'react-native-snackbar';

export async function removeHighestCards(
  roomId: number,
  cardId: number,
  player: playerId,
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
