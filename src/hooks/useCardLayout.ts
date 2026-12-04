import { useMemo } from 'react';
import { EdgeInsets } from 'react-native-safe-area-context';

type Positions = {
  x: number;
  y: number;
};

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

export type Point = {
  x: number;
  y: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CardLayout = {
  tableRect: Rect;
  deckPos: Point;
  prevCardPos: Point;
  discardedCardPos: Point;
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
}: UseCardLayoutParams) => {
  const safeX = insets.left;
  const safeY = insets.top;
  const safeWidth = width - insets.left - insets.right;
  const safeHeight = height - insets.top - insets.bottom;

  const { width: cardWidth, height: cardHeight } = cardSize;

  const deckPos = useMemo(
    () => ({
      x: safeX + safeWidth / 2 - cardWidth / 2,
      y: safeY + safeHeight / 2 - cardHeight / 2,
    }),
    [safeX, safeY, safeWidth, safeHeight, cardWidth, cardHeight],
  );

  const prevCardPos = {
    x: deckPos.x,
    y: deckPos.y - (cardHeight * 3) / 2,
  };

  const discardedCardPos = {
    x: deckPos.x,
    y: deckPos.y + (cardHeight * 3) / 2,
  };

  const FALLBACK_POS = {
    x: deckPos.x,
    y: deckPos.y,
  };

  const tableRect = useMemo(() => {
    const tableWidth = safeWidth * 0.8;
    const tableHeight = safeHeight * 0.5;

    return {
      x: safeX + safeWidth / 2 - tableWidth / 2,
      y: safeY + safeHeight / 2 - tableHeight / 2,
      width: tableWidth,
      height: tableHeight,
    };
  }, [safeX, safeY, safeWidth, safeHeight]);

  const endBtnPos = {
    x: safeX + safeWidth / 2 - 40,
    y: safeY + safeHeight - 160,
  };

  const userPositions = useMemo(() => {
    if (!playersCount || playersCount < 1 || !width || !height) {
      return [];
    }
    const positions: Positions[] = [];

    const cx = safeX + safeWidth / 2;
    const cy = safeY + safeHeight / 2;

    const rx = safeWidth / 2 - userSize / 2 - 20;
    const ry = safeHeight / 2 - userSize / 2 - 64;

    const startAngle = Math.PI / 2;
    const angleStep = (2 * Math.PI) / playersCount;

    for (let i = 0; i < playersCount; i++) {
      const angle = startAngle + i * angleStep;

      const x = cx + rx * Math.cos(angle) - userSize / 2;
      const y = cy + ry * Math.sin(angle) - userSize / 2;

      positions.push({ x, y });
    }

    return positions;
  }, [playersCount, safeWidth, safeHeight, userSize]);

  const getVisualPosition = (targetPlayerId: string) => {
    if (!myPlayerId || !targetPlayerId) {
      return userPositions[0];
    }

    const myIndex = parseInt(myPlayerId.replace('p', ''), 10) - 1;
    const targetIndex = parseInt(targetPlayerId.replace('p', ''), 10) - 1;

    const visualIndex = (targetIndex - myIndex + playersCount) % playersCount;

    return userPositions[visualIndex];
  };

  function computeHandTarget(
    index: number,
    owner: string,
  ): { x: number; y: number } {
    if (owner === 'unset' || !owner) return FALLBACK_POS;
    if (!myPlayerId || !owner) {
      return userPositions[0];
    }

    const myIndex = parseInt(myPlayerId.replace('p', ''), 10) - 1;
    const targetIndex = parseInt(owner.replace('p', ''), 10) - 1;

    const visualIndex = (targetIndex - myIndex + playersCount) % playersCount;

    const target = getVisualPosition(owner);
    if (!target) return { x: 0, y: 0 };

    let initialX = target.x - cardWidth * 2;
    let initialY = target.y + cardHeight;
    let spreadGap = cardWidth * 1.1;
    let verticalSpreadGap = cardHeight * 1.1;
    if (visualIndex === 0) {
      verticalSpreadGap = cardHeight * 1 + cardWidth * 0.4;
      spreadGap = cardWidth * 1.1;
      initialX = target.x - (cardWidth * 5) / 2;
    }

    if (target) {
      if (playersCount === 2) {
        return {
          x: initialX + spreadGap * index,
          y: target.y + 20,
        };
      } else if (playersCount === 3) {
        if (visualIndex === 0) {
          return {
            x: initialX + spreadGap * index,
            y: target.y + 20,
          };
        } else {
          return {
            x: visualIndex === 1 ? target.x - 7 : target.x + 10,
            y: initialY + verticalSpreadGap * index,
          };
        }
      } else if (playersCount === 4) {
        if (visualIndex === 0 || visualIndex === 2) {
          return {
            x: initialX + spreadGap * index,
            y: target.y + 20,
          };
        } else {
          return {
            x: target.x,
            y: initialY + verticalSpreadGap * index,
          };
        }
      } else if (playersCount === 5) {
        if (visualIndex === 0) {
          return {
            x: initialX + spreadGap * index,
            y: target.y + 20,
          };
        } else if (visualIndex === 2 || visualIndex === 3) {
          return {
            x: visualIndex === 2 ? target.x - 40 : target.x + 40,
            y: target.y + 20 + verticalSpreadGap * index,
          };
        } else {
          if (visualIndex !== 0) verticalSpreadGap = cardHeight * 0.6;

          return {
            x: visualIndex === 1 ? target.x - 20 : target.x + 20,
            y: target.y + 10 + verticalSpreadGap * index,
          };
        }
      } else if (playersCount === 6) {
        if (visualIndex === 0 || visualIndex === 3) {
          return {
            x: width / 2 - cardWidth * 3 + spreadGap * index,
            y: visualIndex === 0 ? target.y + 20 : target.y + 40,
          };
        } else if (visualIndex === 2 || visualIndex === 4) {
          if (owner !== myPlayerId) verticalSpreadGap = cardHeight * 0.6;
          return {
            x: visualIndex === 2 ? target.x - 30 : target.x + 30,
            y: target.y - 40 + verticalSpreadGap * index,
          };
        } else {
          return {
            x: visualIndex === 1 ? target.x - 30 : target.x + 30,
            y: target.y - 80 + verticalSpreadGap * index,
          };
        }
      }
    }
    return FALLBACK_POS;
  }

  return {
    tableRect,
    deckPos,
    prevCardPos,
    discardedCardPos,
    endBtnPos,
    userPositions,
    getVisualPosition,
    computeHandTarget,
  };
};

export default useCardLayout;
