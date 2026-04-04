import React from 'react';
import { View } from 'react-native';
import {
  Canvas,
  Group,
  Image,
  Rect,
  Text,
  SkImage,
  SkFont,
} from '@shopify/react-native-skia';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';

import Card from './Card';
import { GameButton } from '../Utility/GameButton';
import { CardData } from '../Screens/Playground';
import { RoomData } from '../Backend/schema';
import { CardLayout } from '../hooks/useCardLayout';

type PlaygroundSceneProps = {
  width: number;
  height: number;

  bg: SkImage | null;
  table: SkImage | null;
  userImage: SkImage | null;
  backCardImg: SkImage | null;

  cards: CardData[];
  room: RoomData | null;

  cardWidth: number;
  cardHeight: number;
  userSize: number;

  layout: CardLayout;
  visualIndexMap: Map<number, number>;
  defaultFont: SkFont | null;

  tapGesture: ReturnType<typeof Gesture.Tap>;
  showEndButton: boolean;
  disableEndButton: boolean;
  onEndGame: () => void;
};
export default function PlaygroundScene({
  width,
  height,
  bg,
  table,
  userImage,
  backCardImg,
  cards,
  room,
  cardWidth,
  cardHeight,
  userSize,
  layout,
  visualIndexMap,
  defaultFont,
  tapGesture,
  showEndButton,
  disableEndButton,
  onEndGame,
}: PlaygroundSceneProps) {
  return (
    <View style={{ width: width, height: height, backgroundColor: '#1e1e1e' }}>
      <GestureHandlerRootView
        style={{ flex: 1, borderWidth: 2, borderColor: '#006effff' }}
      >
        <GestureDetector gesture={tapGesture}>
          <Canvas style={{ flex: 1 }}>
            <Group>
              <Rect x={0} y={0} width={width} height={height} color="#000" />
              {bg && (
                <Image
                  image={bg}
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  fit="cover"
                />
              )}
            </Group>

            <Group>
              {table ? (
                <Image image={table} {...layout.tableRect} fit="contain" />
              ) : (
                <Rect {...layout.tableRect} color="#1178ffff" />
              )}
            </Group>

            <Group>
              {room &&
                Object.entries(room.players).map(([pid, player]) => {
                  const pos = layout.getVisualPosition(pid);

                  return (
                    <Group key={pid}>
                      {userImage && (
                        <Image
                          image={userImage}
                          x={pos.x}
                          y={pos.y}
                          width={userSize}
                          height={userSize}
                        />
                      )}
                      {defaultFont && (
                        <Text
                          text={player.userName || 'Player'}
                          x={pos.x}
                          y={pos.y - 5}
                          font={defaultFont}
                          color="white"
                        />
                      )}
                    </Group>
                  );
                })}
            </Group>

            <Group>
              {[...cards]
                .sort((a, b) => {
                  const indexA = visualIndexMap.get(a.meta.id);
                  const indexB = visualIndexMap.get(b.meta.id);

                  const aInHand = indexA !== undefined;
                  const bInHand = indexB !== undefined;

                  if (aInHand && bInHand) {
                    return indexA! - indexB!;
                  }

                  if (aInHand && !bInHand) return 1;
                  if (!aInHand && bInHand) return -1;

                  return 0;
                })
                .map(card => (
                  <Card
                    key={card.meta.id}
                    x={card.x}
                    y={card.y}
                    owner={card.owner}
                    faceup={card.faceup}
                    backCardImg={backCardImg}
                    faceCardImg={card.cardFaceImg}
                    cardWidth={cardWidth}
                    cardHeight={cardHeight}
                    activePlayer={room?.activePlayer}
                  />
                ))}
            </Group>
          </Canvas>
        </GestureDetector>

        {showEndButton && (
          <View
            style={{
              position: 'absolute',
              left: layout.endBtnPos.x,
              top: layout.endBtnPos.y,
              width: 90,
              height: 20,
              zIndex: 100,
            }}
          >
            <GameButton
              title="End Game"
              danger
              onPress={onEndGame}
              disabled={disableEndButton}
            />
          </View>
        )}
      </GestureHandlerRootView>
    </View>
  );
}
