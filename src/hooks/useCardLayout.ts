// ─────────────────────────────────────────────────────────────────────────────
// useCardLayout.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Added communityCardPositions — 5 slots across the center of the table
//   • Added deckPos (same as before, right of center)
//   • Removed prevCardPos and discardedCardPos (rummy-only)
//   • Everything else (userPositions, getVisualPosition, computeHandTarget) unchanged
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo } from 'react';
import { EdgeInsets } from 'react-native-safe-area-context';

type CardSize = {
  width: number;
  height: number;
};

type UseCardLayoutParams = {
  width: number;
  height: number;
  insets: EdgeInsets;
  playersCount: number;
  myPlayerId: string | null;
  cardSize: CardSize;
  userSize?: number;
};

export type Point = { x: number; y: number };

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CardLayout = {
  tableRect: Rect;
  deckPos: Point;
  /** 5 positions for community cards (flop 0-2, turn 3, river 4) */
  communityCardPositions: Point[];
  endBtnPos: Point;
  userPositions: Point[];
  getVisualPosition: (playerId: string) => Point;
  computeHandTarget: (index: number, owner: string) => Point;
};

const useCardLayout = ({
  width,
  height,
  insets,
  playersCount,
  myPlayerId,
  cardSize,
  userSize = 40,
}: UseCardLayoutParams): CardLayout => {
  const safeX      = insets.left;
  const safeY      = insets.top;
  const safeWidth  = width  - insets.left - insets.right;
  const safeHeight = height - insets.top  - insets.bottom;

  const { width: cardWidth, height: cardHeight } = cardSize;

  // ── Deck position (right-center of table) ─────────────────────────────────
  const deckPos = useMemo(
    () => ({
      x: safeX + safeWidth * 0.72 - cardWidth / 2,
      y: safeY + safeHeight / 2   - cardHeight / 2,
    }),
    [safeX, safeY, safeWidth, safeHeight, cardWidth, cardHeight],
  );

  // ── Community card positions (5 slots across the center) ──────────────────
  const communityCardPositions = useMemo<Point[]>(() => {
    const totalWidth = 5 * cardWidth + 4 * (cardWidth * 0.2); // 5 cards + gaps
    const startX     = safeX + safeWidth / 2 - totalWidth / 2;
    const y          = safeY + safeHeight / 2 - cardHeight / 2;

    return Array.from({ length: 5 }, (_, i) => ({
      x: startX + i * cardWidth * 1.2,
      y,
    }));
  }, [safeX, safeY, safeWidth, safeHeight, cardWidth, cardHeight]);

  // ── Table oval ────────────────────────────────────────────────────────────
  const tableRect = useMemo<Rect>(() => {
    const tableWidth  = safeWidth  * 0.8;
    const tableHeight = safeHeight * 0.5;
    return {
      x:      safeX + safeWidth  / 2 - tableWidth  / 2,
      y:      safeY + safeHeight / 2 - tableHeight / 2,
      width:  tableWidth,
      height: tableHeight,
    };
  }, [safeX, safeY, safeWidth, safeHeight]);

  const endBtnPos: Point = {
    x: safeX + safeWidth / 2 - 40,
    y: safeY + safeHeight - 160,
  };

  const FALLBACK_POS: Point = { x: deckPos.x, y: deckPos.y };

  // ── Player seat positions (oval) ──────────────────────────────────────────
  const userPositions = useMemo<Point[]>(() => {
    if (!playersCount || playersCount < 1 || !width || !height) return [];

    const cx = safeX + safeWidth  / 2;
    const cy = safeY + safeHeight / 2;
    const rx = safeWidth  / 2 - userSize / 2 - 20;
    const ry = safeHeight / 2 - userSize / 2 - 40;

    const startAngle = Math.PI / 2;
    const angleStep  = (2 * Math.PI) / playersCount;

    return Array.from({ length: playersCount }, (_, i) => {
      const angle = startAngle + i * angleStep;
      return {
        x: cx + rx * Math.cos(angle) - userSize / 2,
        y: cy + ry * Math.sin(angle) - userSize / 2,
      };
    });
  }, [playersCount, safeWidth, safeHeight, userSize]);

  // ── Visual position for a player (relative to local player = bottom) ──────
  const getVisualPosition = (targetPlayerId: string): Point => {
    if (!myPlayerId || !targetPlayerId) return userPositions[0] ?? FALLBACK_POS;

    const myIndex     = parseInt(myPlayerId.replace('p', ''), 10) - 1;
    const targetIndex = parseInt(targetPlayerId.replace('p', ''), 10) - 1;
    const visualIndex = (targetIndex - myIndex + playersCount) % playersCount;

    return userPositions[visualIndex] ?? FALLBACK_POS;
  };

  // ── Hand target position for card animation ───────────────────────────────
  function computeHandTarget(index: number, owner: string): Point {
    if (owner === 'unset' || !owner) return FALLBACK_POS;
    if (!myPlayerId) return userPositions[0] ?? FALLBACK_POS;

    const myIndex     = parseInt(myPlayerId.replace('p', ''), 10) - 1;
    const targetIndex = parseInt(owner.replace('p', ''), 10) - 1;
    const visualIndex = (targetIndex - myIndex + playersCount) % playersCount;

    const target = getVisualPosition(owner);
    if (!target) return { x: 0, y: 0 };

    // Poker: only 2 hole cards per player — keep them tightly spaced
    const spreadGap       = cardWidth * 1.1;
    const vertSpreadGap   = cardHeight * 1.1;
    const initialX        = target.x - cardWidth;   // centre 2 cards around avatar

    if (visualIndex === 0) {
      // Local player — show at bottom, face-up, slightly larger spread
      return {
        x: initialX + spreadGap * index,
        y: target.y + 20,
      };
    }

    if (playersCount === 2) {
      return {
        x: initialX + spreadGap * index,
        y: target.y + 20,
      };
    }

    // Side players — stack cards vertically near their avatar
    if (playersCount <= 4) {
      if (visualIndex === 0 || visualIndex === 2) {
        return { x: initialX + spreadGap * index, y: target.y + 20 };
      }
      return { x: target.x, y: target.y + 20 + vertSpreadGap * index };
    }

    // 5+ players — tighter layout
    if (visualIndex === 0) {
      return { x: initialX + spreadGap * index, y: target.y + 20 };
    }
    return {
      x: visualIndex % 2 === 0 ? target.x - 10 : target.x + 10,
      y: target.y + 10 + vertSpreadGap * 0.6 * index,
    };
  }

  return {
    tableRect,
    deckPos,
    communityCardPositions,
    endBtnPos,
    userPositions,
    getVisualPosition,
    computeHandTarget,
  };
};

export default useCardLayout;