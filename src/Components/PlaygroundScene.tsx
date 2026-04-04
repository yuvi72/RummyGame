import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import {
  Canvas,
  Group,
  Image,
  Rect,
  Text as SkText,
  SkImage,
  SkFont,
} from '@shopify/react-native-skia';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';

import Card from './Card';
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

  // Optional extras for HUD
  myPlayerId?: string | null;
  onRules?: () => void;
  roomId?: number;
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
  myPlayerId,
  onRules,
  roomId,
}: PlaygroundSceneProps) {
  // Pulse animation for active-turn badge
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const isMyTurn = myPlayerId && room?.activePlayer === myPlayerId;
  const activePlayerName = room?.activePlayer
    ? room.players[room.activePlayer]?.userName
    : null;

  useEffect(() => {
    if (isMyTurn) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isMyTurn]);

  return (
    <View style={{ width, height, backgroundColor: '#0a0a0f' }}>
      {/* ── Canvas layer (Skia) ───────────────────────── */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GestureDetector gesture={tapGesture}>
          <Canvas style={{ flex: 1 }}>
            <Group>
              <Rect x={0} y={0} width={width} height={height} color="#0a0a0f" />
              {bg && (
                <Image image={bg} x={0} y={0} width={width} height={height} fit="cover" />
              )}
            </Group>

            <Group>
              {table ? (
                <Image image={table} {...layout.tableRect} fit="contain" />
              ) : (
                <Rect {...layout.tableRect} color="#0d2a1a" />
              )}
            </Group>

            {/* Player avatars + names */}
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
                        <SkText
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

            {/* Cards */}
            <Group>
              {[...cards]
                .sort((a, b) => {
                  const indexA = visualIndexMap.get(a.meta.id);
                  const indexB = visualIndexMap.get(b.meta.id);
                  const aInHand = indexA !== undefined;
                  const bInHand = indexB !== undefined;
                  if (aInHand && bInHand) return indexA! - indexB!;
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
      </GestureHandlerRootView>

      {/* ── HUD overlay (React Native views) ─────────── */}

      {/* Top bar */}
      <View style={styles.topBar} pointerEvents="box-none">
        <View style={styles.topBarLeft}>
          <View style={styles.roomBadge}>
            <Text style={styles.suitIcon}>♠</Text>
            <Text style={styles.roomBadgeText}>
              {roomId ? `Room #${roomId}` : 'Game'}
            </Text>
          </View>
        </View>

        {onRules && (
          <Pressable
            style={({ pressed }) => [styles.rulesBtn, pressed && { opacity: 0.7 }]}
            onPress={onRules}
          >
            <Text style={styles.rulesBtnText}>Rules</Text>
          </Pressable>
        )}
      </View>

      {/* Turn indicator badge */}
      {activePlayerName && (
        <View style={styles.turnBadgeContainer} pointerEvents="none">
          <Animated.View
            style={[
              styles.turnBadge,
              isMyTurn && styles.turnBadgeActive,
              { transform: [{ scale: isMyTurn ? pulseAnim : 1 }] },
            ]}
          >
            <View style={[styles.turnDot, isMyTurn && styles.turnDotActive]} />
            <Text style={[styles.turnText, isMyTurn && styles.turnTextActive]}>
              {isMyTurn ? 'Your turn' : `${activePlayerName}'s turn`}
            </Text>
          </Animated.View>
        </View>
      )}

      {/* End Game button */}
      {showEndButton && (
        <View style={styles.endBtnContainer} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [
              styles.endBtn,
              disableEndButton && styles.endBtnDisabled,
              pressed && !disableEndButton && styles.endBtnPressed,
            ]}
            onPress={onEndGame}
            disabled={disableEndButton}
          >
            <Text style={[styles.endBtnText, disableEndButton && styles.endBtnTextDisabled]}>
              End Turn
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,10,15,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.15)',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  suitIcon: {
    fontSize: 11,
    color: '#4ade80',
  },
  roomBadgeText: {
    fontSize: 12,
    color: '#d4d4d8',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  rulesBtn: {
    backgroundColor: 'rgba(10,10,15,0.75)',
    borderWidth: 1,
    borderColor: '#2d2d35',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 14,
  },
  rulesBtnText: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },

  // Turn indicator
  turnBadgeContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 56,
    alignItems: 'center',
  },
  turnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(10,10,15,0.8)',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 14,
  },
  turnBadgeActive: {
    backgroundColor: 'rgba(10,10,15,0.9)',
    borderColor: 'rgba(74,222,128,0.4)',
  },
  turnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3f3f46',
  },
  turnDotActive: {
    backgroundColor: '#4ade80',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  turnText: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },
  turnTextActive: {
    color: '#4ade80',
  },

  // End Game button
  endBtnContainer: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  endBtn: {
    height: 46,
    paddingHorizontal: 32,
    borderRadius: 14,
    backgroundColor: 'rgba(127, 29, 29, 0.9)',
    borderWidth: 1,
    borderColor: '#991b1b',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  endBtnDisabled: {
    backgroundColor: 'rgba(24, 24, 27, 0.8)',
    borderColor: '#27272a',
    shadowOpacity: 0,
    elevation: 0,
  },
  endBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
  endBtnText: {
    color: '#fca5a5',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  endBtnTextDisabled: {
    color: '#3f3f46',
  },
});