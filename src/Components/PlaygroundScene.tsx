import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  onRules?: () => void;

  myPlayerId?: string | null;
};

// ── Turn indicator pill ────────────────────────────────────────────────────────
function TurnPill({
  room,
  myPlayerId,
}: {
  room: RoomData | null;
  myPlayerId?: string | null;
}) {
  if (!room?.activePlayer || !room?.players) return null;

  const isMyTurn = room.activePlayer === myPlayerId;
  const activePlayerName =
    room.players[room.activePlayer]?.userName ?? 'Unknown';

  return (
    <View
      style={[
        pillStyles.pill,
        isMyTurn ? pillStyles.myTurn : pillStyles.otherTurn,
      ]}
    >
      <View style={[pillStyles.dot, isMyTurn ? pillStyles.dotGreen : pillStyles.dotGray]} />
      <Text style={pillStyles.text} numberOfLines={1}>
        {isMyTurn ? 'YOUR TURN' : `${activePlayerName}'S TURN`}
      </Text>
    </View>
  );
}

// ── Icon button (Rules / End) ─────────────────────────────────────────────────
function IconButton({
  label,
  onPress,
  disabled = false,
  variant = 'ghost',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'ghost' | 'danger';
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: 'rgba(255,255,255,0.1)' }}
      style={({ pressed }) => [
        iconBtnStyles.btn,
        variant === 'danger' ? iconBtnStyles.danger : iconBtnStyles.ghost,
        disabled && iconBtnStyles.disabled,
        pressed && !disabled && iconBtnStyles.pressed,
      ]}
    >
      <Text
        style={[
          iconBtnStyles.label,
          disabled && iconBtnStyles.disabledLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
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
  onRules,
  myPlayerId,
}: PlaygroundSceneProps) {
  const insets = useSafeAreaInsets();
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
    <View style={{ width, height, backgroundColor: '#0f0f11' }}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GestureDetector gesture={tapGesture}>
          <Canvas style={{ flex: 1 }}>
            {/* Background */}
            <Group>
              <Rect x={0} y={0} width={width} height={height} color="#0f0f11" />
              {bg && (
                <Image image={bg} x={0} y={0} width={width} height={height} fit="cover" />
              )}
            </Group>

            {/* Table */}
            <Group>
              {table ? (
                <Image image={table} {...layout.tableRect} fit="contain" />
              ) : (
                <Rect {...layout.tableRect} color="#14532d" />
              )}
            </Group>

            {/* Player avatars + names */}
            <Group>
              {room &&
                Object.entries(room.players).map(([pid, player]) => {
                  const pos = layout.getVisualPosition(pid);
                  const isActive = pid === room.activePlayer;

                  return (
                    <Group key={pid}>
                      {/* Active player highlight ring */}
                      {isActive && (
                        <Rect
                          x={pos.x - 3}
                          y={pos.y - 3}
                          width={userSize + 6}
                          height={userSize + 6}
                          color="rgba(34,197,94,0.25)"
                          style={{ value: 'stroke' }}
                        />
                      )}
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
                          color={isActive ? '#22c55e' : '#ffffff'}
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

        {/* ── Native HUD overlay ───────────────────────────────────────────── */}
        <View
          style={[hudStyles.topBar, { top: Math.max(insets.top, 12) + 6 }]}
          pointerEvents="box-none"
        >
          {/* Turn pill — top left */}
          <View style={hudStyles.topLeft} pointerEvents="none">
            <TurnPill room={room} myPlayerId={myPlayerId} />
          </View>

          {/* Top-right controls: Rules + End Game */}
          <View style={hudStyles.topRight}>
            {onRules && (
              <IconButton label="RULES" onPress={onRules} variant="ghost" />
            )}
            {showEndButton && (
              <IconButton
                label="END"
                onPress={onEndGame}
                variant="danger"
                disabled={disableEndButton}
              />
            )}
          </View>
        </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const ACCENT = '#22c55e';
const SURFACE = '#18181b';

const hudStyles = StyleSheet.create({
  topBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topLeft: {
    flexShrink: 1,
    maxWidth: '52%',
  },
  topRight: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
});

const pillStyles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  myTurn: {
    backgroundColor: 'rgba(20,83,45,0.85)',
    borderColor: '#16a34a',
  },
  otherTurn: {
    backgroundColor: 'rgba(24,24,27,0.85)',
    borderColor: '#3f3f46',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotGreen: {
    backgroundColor: ACCENT,
  },
  dotGray: {
    backgroundColor: '#52525b',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
});

const iconBtnStyles = StyleSheet.create({
  btn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    backgroundColor: 'rgba(24,24,27,0.80)',
    borderColor: '#3f3f46',
  },
  danger: {
    backgroundColor: 'rgba(127,29,29,0.90)',
    borderColor: '#b91c1c',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  disabledLabel: {
    color: '#52525b',
  },
});