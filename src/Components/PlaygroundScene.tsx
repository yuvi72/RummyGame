// ─────────────────────────────────────────────────────────────────────────────
// PlaygroundScene.tsx  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Added community card slots (5 face-up cards in the center)
//   • Added pot display on the canvas
//   • Added phase badge (PRE-FLOP / FLOP / TURN / RIVER)
//   • Added player chip counts under each avatar
//   • Added dealer button (D) indicator
//   • BettingPanel is NOT rendered here — Playground.tsx places it as a
//     native overlay below this canvas
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import {
  Canvas,
  Group,
  Image,
  Rect,
  Text as SkText,
  RoundedRect,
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

// ── Phase badge label ─────────────────────────────────────────────────────────
const PHASE_LABELS: Record<string, string> = {
  'pre-flop': 'PRE-FLOP',
  'flop':     'FLOP',
  'turn':     'TURN',
  'river':    'RIVER',
  'showdown': 'SHOWDOWN',
};

// ── Turn indicator pill ───────────────────────────────────────────────────────
function TurnPill({
  room,
  myPlayerId,
}: {
  room: RoomData | null;
  myPlayerId?: string | null;
}) {
  if (!room?.activePlayer || !room?.players) return null;

  const isMyTurn          = room.activePlayer === myPlayerId;
  const activePlayerName  = room.players[room.activePlayer]?.userName ?? 'Unknown';
  const phaseLabel        = PHASE_LABELS[room.phase ?? ''] ?? '';

  return (
    <View style={pillStyles.wrapper}>
      {phaseLabel ? (
        <View style={pillStyles.phaseBadge}>
          <Text style={pillStyles.phaseText}>{phaseLabel}</Text>
        </View>
      ) : null}
      <View style={[pillStyles.pill, isMyTurn ? pillStyles.myTurn : pillStyles.otherTurn]}>
        <View style={[pillStyles.dot, isMyTurn ? pillStyles.dotGreen : pillStyles.dotGray]} />
        <Text style={pillStyles.text}>
          {isMyTurn ? 'YOUR TURN' : `${activePlayerName}'S TURN`}
        </Text>
      </View>
    </View>
  );
}

// ── Pot display ───────────────────────────────────────────────────────────────
function PotDisplay({ room }: { room: RoomData | null }) {
  const pot = room?.pot ?? 0;
  if (pot === 0) return null;

  return (
    <View style={potStyles.container}>
      <Text style={potStyles.label}>POT</Text>
      <Text style={potStyles.amount}>{pot.toLocaleString()}</Text>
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
      <Text style={[iconBtnStyles.label, disabled && iconBtnStyles.disabledLabel]}>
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
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isMyTurn  = myPlayerId && room?.activePlayer === myPlayerId;

  useEffect(() => {
    if (isMyTurn) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1,    duration: 700, useNativeDriver: true }),
        ]),
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isMyTurn]);

  // Community card slots — 5 positions from layout
  const communityPositions = layout.communityCardPositions ?? [];

  // Which community card IDs are currently on the board
  const cc = room?.communityCards;
  const boardCardIds = new Set<number>();
  Object.values(cc?.flop ?? []).forEach(c => boardCardIds.add(c.id));
  if (cc?.turn)  boardCardIds.add(cc.turn.id);
  if (cc?.river) boardCardIds.add(cc.river.id);

  return (
    <View style={{ width, height, backgroundColor: '#0f0f11' }}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GestureDetector gesture={tapGesture}>
          <Canvas style={{ flex: 1 }}>

            {/* ── Background ────────────────────────────────────────── */}
            <Group>
              <Rect x={0} y={0} width={width} height={height} color="#0f0f11" />
              {bg && (
                <Image image={bg} x={0} y={0} width={width} height={height} fit="cover" />
              )}
            </Group>

            {/* ── Table ─────────────────────────────────────────────── */}
            <Group>
              {table ? (
                <Image image={table} {...layout.tableRect} fit="contain" />
              ) : (
                <Rect {...layout.tableRect} color="#14532d" />
              )}
            </Group>

            {/* ── Community card placeholder slots ───────────────────── */}
            <Group>
              {communityPositions.map((pos, i) => (
                <RoundedRect
                  key={`slot-${i}`}
                  x={pos.x}
                  y={pos.y}
                  width={cardWidth}
                  height={cardHeight}
                  r={6}
                  color="rgba(255,255,255,0.04)"
                  style={{ value: 'stroke' }}
                />
              ))}
            </Group>

            {/* ── Player avatars + names + chips ────────────────────── */}
            <Group>
              {room &&
                Object.entries(room.players).map(([pid, player]) => {
                  const pos      = layout.getVisualPosition(pid);
                  const isActive = pid === room.activePlayer;
                  const isDealer = Object.keys(room.players).sort()[room.dealerIndex ?? 0] === pid;

                  return (
                    <Group key={pid}>
                      {/* Active player highlight */}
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

                      {/* Player name */}
                      {defaultFont && (
                        <SkText
                          text={player.userName || 'Player'}
                          x={pos.x}
                          y={pos.y - 5}
                          font={defaultFont}
                          color={isActive ? '#22c55e' : '#ffffff'}
                        />
                      )}

                      {/* Chip count */}
                      {defaultFont && (
                        <SkText
                          text={`${(player.chips ?? 0).toLocaleString()}`}
                          x={pos.x}
                          y={pos.y + userSize + 14}
                          font={defaultFont}
                          color="#fbbf24"
                        />
                      )}

                      {/* Dealer button (D) */}
                      {isDealer && defaultFont && (
                        <SkText
                          text="D"
                          x={pos.x + userSize + 4}
                          y={pos.y + userSize / 2}
                          font={defaultFont}
                          color="#fbbf24"
                        />
                      )}

                      {/* Folded indicator */}
                      {player.hasFolded && defaultFont && (
                        <SkText
                          text="FOLDED"
                          x={pos.x}
                          y={pos.y + userSize + 28}
                          font={defaultFont}
                          color="#ef4444"
                        />
                      )}
                    </Group>
                  );
                })}
            </Group>

            {/* ── Cards ─────────────────────────────────────────────── */}
            <Group>
              {[...cards]
                .sort((a, b) => {
                  const indexA  = visualIndexMap.get(a.meta.id);
                  const indexB  = visualIndexMap.get(b.meta.id);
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

      {/* ── Native HUD overlays ───────────────────────────────────────── */}

      {/* Turn pill + phase badge — centered at top */}
      <View style={hudStyles.topCenter} pointerEvents="none">
        <TurnPill room={room} myPlayerId={myPlayerId} />
      </View>

      {/* Pot display — centered, just above the table */}
      <View style={hudStyles.potCenter} pointerEvents="none">
        <PotDisplay room={room} />
      </View>

      {/* Top-right: Rules + End */}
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
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const hudStyles = StyleSheet.create({
  topCenter: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  potCenter: {
    position: 'absolute',
    top: '38%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  topRight: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
});

const pillStyles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 5,
  },
  phaseBadge: {
    backgroundColor: 'rgba(251,191,36,0.12)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.3)',
  },
  phaseText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fbbf24',
    letterSpacing: 2,
  },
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
  dot: { width: 7, height: 7, borderRadius: 4 },
  dotGreen: { backgroundColor: '#22c55e' },
  dotGray:  { backgroundColor: '#52525b' },
  text: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
});

const potStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,10,14,0.75)',
    borderRadius: 12,
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  label: {
    fontSize: 9,
    fontWeight: '800',
    color: '#4ade80',
    letterSpacing: 1.5,
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f4f4f5',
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
  disabled:      { opacity: 0.4 },
  pressed:       { opacity: 0.75, transform: [{ scale: 0.96 }] },
  label:         { fontSize: 11, fontWeight: '800', color: '#f4f4f5', letterSpacing: 1.5, textTransform: 'uppercase' },
  disabledLabel: { color: '#52525b' },
});