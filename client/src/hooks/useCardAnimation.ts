import { useEffect, useRef } from 'react';
import { CardData } from '../Screens/Playground';
import { CardState } from '../../../shared/constants/cardTypes';
import {
  Easing,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Params = {
  cards: CardData[];
  logicalCards: {
    id: number;
    owner: string;
    state: CardState;
    indexInHand: number | null;
  }[];
  orderedHands: Record<string, { id: number }[]>;
  layout: {
    deckPos: { x: number; y: number };
    prevCardPos: { x: number; y: number };
    discardedCardPos: { x: number; y: number };
    computeHandTarget: (
      index: number,
      owner: string,
    ) => { x: number; y: number };
  };
  myPlayerId: string | null;
  revealAllCards: boolean;
  room: any;
};

export default function useCardAnimations({
  cards,
  logicalCards,
  orderedHands,
  layout,
  myPlayerId,
  revealAllCards,
  room,
}: Params) {
  const prevStateRef = useRef<Record<number, CardState>>({});
  const prevIndexRef = useRef<Record<number, number | null>>({});

  const animateCardToHand = (
    card: CardData,
    player: string,
    visualIndex: number,
  ) => {
    const target = layout.computeHandTarget(visualIndex, player);
    if (!target) return;
    if (target) {
      card.x.value = withTiming(target.x, {
        duration: 800,
        easing: Easing.out(Easing.exp),
      });
      card.y.value = withTiming(target.y, {
        duration: 800,
        easing: Easing.out(Easing.exp),
      });
    }
  };

  const animateCardToPrev = (card: CardData) => {
    card.faceup.value = true;

    card.x.value = withTiming(layout.prevCardPos.x, {
      duration: 800,
      easing: Easing.out(Easing.exp),
    });
    card.y.value = withTiming(layout.prevCardPos.y, {
      duration: 800,
      easing: Easing.out(Easing.exp),
    });
  };

  const animateCardToCollected = (card: CardData) => {
    const popY = card.y.value - 25;

    card.y.value = withSequence(
      withTiming(popY, { duration: 300 }),
      withDelay(200, withTiming(layout.discardedCardPos.y, { duration: 500 })),
    );

    card.x.value = withDelay(
      200,
      withTiming(layout.discardedCardPos.x, { duration: 500 }),
    );

    card.faceup.value = false;
  };



  useEffect(() => {

    logicalCards.forEach(lc => {
      const card = cards.find(c => c.meta.id === lc.id);
      if (!card) return;

      card.owner.value = lc.owner;
      card.state.value = lc.state;
      card.indexInHand.value = lc.indexInHand;

      const isMine = lc.owner === myPlayerId;

      card.faceup.value = revealAllCards
        ? true
        : lc.state === 'hand'
        ? isMine
        : lc.state === 'prevcard'
        ? true
        : false;
    });
  }, [logicalCards, revealAllCards, myPlayerId]);

  useEffect(() => {

    const isInitialDeal = room?.status === 'playing' && room?.turnNumber === 0;

    logicalCards.forEach(lc => {
      const card = cards.find(c => c.meta.id === lc.id);
      if (!card) return;

      const prevState = prevStateRef.current[lc.id];
      const prevIndex = prevIndexRef.current[lc.id];

      const stateChanged = prevState !== lc.state;
      const indexChanged = prevIndex !== lc.indexInHand;

      if (!isInitialDeal && !stateChanged && !indexChanged) return;

      if (lc.state === 'hand') {
        const hand = orderedHands[lc.owner];
        if (!hand) return;

        const visualIndex = hand.findIndex(c => c.id === lc.id);
        if (visualIndex === -1) return;

        const target = layout.computeHandTarget(visualIndex, lc.owner);
        if (!target) return;

        if (isInitialDeal) {
          const delay = visualIndex * 120;

          card.x.value = withDelay(
            delay,
            withTiming(target.x, {
              duration: 500,
              easing: Easing.out(Easing.cubic),
            }),
          );

          card.y.value = withDelay(
            delay,
            withTiming(target.y, {
              duration: 500,
              easing: Easing.out(Easing.cubic),
            }),
          );
        } else {
          animateCardToHand(card, lc.owner, visualIndex);
        }
      }

      if (lc.state === 'deck') {
        card.x.value = withTiming(layout.deckPos.x);
        card.y.value = withTiming(layout.deckPos.y);
      }

      if (lc.state === 'prevcard') {
        card.faceup.value = true;
        animateCardToPrev(card);
      }

      if (lc.state === 'collected') {
        animateCardToCollected(card);
      }

      if (!isInitialDeal) {
        prevStateRef.current[lc.id] = lc.state;
        prevIndexRef.current[lc.id] = lc.indexInHand;
      }
    });
  }, [logicalCards, orderedHands, layout, room]);
}
