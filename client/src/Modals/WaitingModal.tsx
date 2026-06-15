import React, { useEffect, useRef } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  Animated,
} from 'react-native';
import { RoomData } from '../../../shared/types/schema';

type WaitingModalProps = {
  visible: boolean;
  room: RoomData;
  myPlayerId: string | null;
  isHost: boolean | null;
  onLeave: () => void;
  onToggleReady: (value: boolean) => void;
  onStartGame: () => void;
};

export default function WaitingModal({
  visible,
  room,
  myPlayerId,
  isHost,
  onLeave,
  onToggleReady,
  onStartGame,
}: WaitingModalProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [visible]);

  if (!room || !myPlayerId) return null;

  const players = Object.entries(room.players ?? {});
  const activePlayers = players.filter(([_, p]) => !p.dropped && p.connected);
  const joinedCount = activePlayers.length;
  const totalCount = room.playerCount;

  const allReady =
    activePlayers.length === room.playerCount &&
    activePlayers.every(([_, p]) => {
      const isHostPlayer = p.userId === room.hostUid;
      return isHostPlayer ? true : p.ready;
    });

  const me = room.players[myPlayerId];

  // Player slot dots
  const renderSlots = () => {
    const slots = [];
    for (let i = 0; i < totalCount; i++) {
      const filled = i < joinedCount;
      slots.push(
        <View key={i} style={[styles.slotDot, filled ? styles.slotFilled : styles.slotEmpty]}>
          {filled && <View style={styles.slotInner} />}
        </View>
      );
    }
    return slots;
  };

  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.headerBar} />

          {/* Pulse indicator */}
          <View style={styles.pulseWrapper}>
            <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseAnim }] }]} />
            <View style={styles.pulseCenter}>
              <Text style={styles.pulseSuit}>♠</Text>
            </View>
          </View>

          <Text style={styles.title}>Room Lobby</Text>
          <Text style={styles.roomIdText}>Room #{room.roomId}</Text>

          {/* Player slot visualization */}
          <View style={styles.slotContainer}>
            <Text style={styles.slotLabel}>
              <Text style={styles.slotCount}>{joinedCount}</Text>
              <Text style={styles.slotOf}> / {totalCount}</Text>
              <Text style={styles.slotOf}> Players</Text>
            </Text>
            <View style={styles.slotsRow}>{renderSlots()}</View>
          </View>

          {/* Player list */}
          <View style={styles.playerList}>
            {players.map(([key, player]) => {
              const isHostPlayer = player.userId === room.hostUid;
              const isReady = isHostPlayer ? true : player.ready;
              return (
                <View key={key} style={styles.playerRow}>
                  <View style={styles.playerLeft}>
                    {isHostPlayer && <Text style={styles.crownIcon}>♚ </Text>}
                    <Text style={styles.playerName}>{player.userName}</Text>
                  </View>
                  <View style={[styles.statusBadge, isReady ? styles.readyBadge : styles.notReadyBadge]}>
                    <View style={[styles.statusDot, isReady ? styles.statusDotReady : styles.statusDotWaiting]} />
                    <Text style={[styles.statusText, isReady ? styles.statusTextReady : styles.statusTextWaiting]}>
                      {isHostPlayer ? 'HOST' : isReady ? 'READY' : 'WAITING'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <Text style={styles.hint}>
            {isHost
              ? allReady
                ? '✓ All ready — you can start the game'
                : 'Waiting for all players to be ready'
              : me?.ready
              ? 'You\'re ready. Waiting for others...'
              : 'Press Ready when you\'re prepared'}
          </Text>

          {/* Actions */}
          <View style={styles.actions}>
            {isHost ? (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  !allReady && styles.disabledBtn,
                  pressed && allReady && { opacity: 0.85 },
                ]}
                disabled={!allReady}
                onPress={onStartGame}
              >
                <Text style={styles.primaryText}>START GAME</Text>
              </Pressable>
            ) : (
              me && (
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    me.ready && styles.unreadyBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => onToggleReady(!me.ready)}
                >
                  <Text style={[styles.primaryText, me.ready && styles.unreadyText]}>
                    {me.ready ? 'CANCEL READY' : 'READY'}
                  </Text>
                </Pressable>
              )
            )}

            <Pressable
              style={({ pressed }) => [styles.leaveBtn, pressed && { opacity: 0.7 }]}
              onPress={onLeave}
            >
              <Text style={styles.leaveText}>Leave Room</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '88%',
    maxWidth: 360,
    backgroundColor: '#111117',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2d2d35',
    alignItems: 'center',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 12,
  },
  headerBar: {
    width: 36,
    height: 3,
    backgroundColor: '#2d2d35',
    borderRadius: 2,
    marginBottom: 24,
  },
  pulseWrapper: {
    width: 72,
    height: 72,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  pulseRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
    backgroundColor: 'rgba(74, 222, 128, 0.06)',
  },
  pulseCenter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#2d2d35',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseSuit: {
    fontSize: 20,
    color: '#4ade80',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  roomIdText: {
    fontSize: 12,
    color: '#3f3f46',
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 20,
  },
  slotContainer: {
    width: '100%',
    backgroundColor: '#0a0a0f',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    marginBottom: 16,
  },
  slotLabel: {
    marginBottom: 10,
  },
  slotCount: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  slotOf: {
    fontSize: 14,
    color: '#52525b',
    fontWeight: '600',
  },
  slotsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slotFilled: {
    backgroundColor: 'rgba(74, 222, 128, 0.2)',
    borderWidth: 1,
    borderColor: '#4ade80',
  },
  slotEmpty: {
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  slotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80',
  },
  playerList: {
    width: '100%',
    marginBottom: 14,
  },
  playerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#1e1e26',
  },
  playerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  crownIcon: {
    fontSize: 14,
    color: '#fbbf24',
    marginRight: 4,
  },
  playerName: {
    fontSize: 15,
    color: '#e4e4f0',
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 5,
  },
  readyBadge: {
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.25)',
  },
  notReadyBadge: {
    backgroundColor: 'rgba(113, 113, 122, 0.1)',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  statusDotReady: { backgroundColor: '#4ade80' },
  statusDotWaiting: { backgroundColor: '#52525b' },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statusTextReady: { color: '#4ade80' },
  statusTextWaiting: { color: '#52525b' },
  hint: {
    fontSize: 12,
    color: '#3f3f46',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: '#4ade80',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  unreadyBtn: {
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#2d2d35',
    shadowOpacity: 0,
    elevation: 0,
  },
  disabledBtn: {
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  unreadyText: {
    color: '#71717a',
  },
  leaveBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  leaveText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
  },
});