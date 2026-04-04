import React, { useEffect, useRef } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RoomData } from '../Backend/schema'; 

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
  // Animation for the pulsing glow effect

  if (!room) return null;

  const players = Object.entries(room.players ?? {});
  const activePlayers = players.filter(([_, p]) => !p.dropped && p.connected);

  const allReady =
    activePlayers.length === room.playerCount &&
    activePlayers.every(([key, p]) => {
      const isHostPlayer = p.userId === room.hostUid;
      return isHostPlayer ? true : p.ready;
    });

  if (!myPlayerId) {
    console.log('my player id does not exist');
    return null;
  }

  const me = room.players[myPlayerId];

  // useEffect(() => {
  //   if (visible) {
  //     Animated.loop(
  //       Animated.sequence([
  //         Animated.timing(pulseAnim, {
  //           toValue: 1.2,
  //           duration: 1000,
  //           easing: Easing.inOut(Easing.ease),
  //           useNativeDriver: true,
  //         }),
  //         Animated.timing(pulseAnim, {
  //           toValue: 1,
  //           duration: 1000,
  //           easing: Easing.inOut(Easing.ease),
  //           useNativeDriver: true,
  //         }),
  //       ]),
  //     ).start();
  //   } else {
  //     pulseAnim.setValue(1);
  //   }
  // }, [visible]);

  // Render visual dots for player count (e.g., ● ● ○ ○)

  // const renderPlayerSlots = () => {
  //   const slots = [];
  //   for (let i = 0; i < playerCount; i++) {
  //     const isFilled = i < joinedPlayers;
  //     slots.push(
  //       <View
  //         key={i}
  //         style={[
  //           styles.slotDot,
  //           isFilled ? styles.slotFilled : styles.slotEmpty,
  //         ]}
  //       />,
  //     );
  //   }
  //   return <View style={styles.slotsContainer}>{slots}</View>;
  // };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Header Line (consistent with other modals) */}
          <View style={styles.headerBar} />

          {/* Animated Spinner Container */}
          {/* <View style={styles.animationWrapper}>
            <Animated.View
              style={[
                styles.pulseCircle,
                {
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            />
            <View style={styles.spinnerCenter}>
              <ActivityIndicator size="large" color="#4ade80" />
            </View>
          </View> */}

          <Text style={styles.title}>Room Lobby</Text>
          <Text style={styles.subtext}>
            {isHost
              ? allReady
                ? 'All players ready. You can start the game.'
                : 'Waiting for all players to be ready.'
              : me?.ready
              ? 'You are ready. Waiting for others.'
              : 'Press Ready when you are prepared.'}
          </Text>

          {players.map(([key, player]) => {
            const isHostPlayer = player.userId === room.hostUid;

            return (
              <View key={key} style={styles.playerRow}>
                <View style={styles.playerLeft}>
                  <Text style={styles.playerName}>
                    {isHostPlayer && '👑 '} {player.userName}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    player.ready ? styles.readyBadge : styles.notReadyBadge,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {player.ready ? 'READY' : 'NOT READY'}
                  </Text>
                </View>
              </View>
            );
          })}

          {/* Visual Player Count */}
          {/* <View style={styles.statusContainer}>
            <Text style={styles.countText}>
              <Text style={styles.highlight}>{joinedPlayers}</Text> /{' '}
              {playerCount} Players
            </Text>
            {renderPlayerSlots()}
          </View> */}

          {/* Action Button */}
          <View style={styles.actions}>
            {isHost ? (
              <Pressable
                style={[styles.primaryBtn, !allReady && styles.disabledBtn]}
                disabled={!allReady}
                onPress={onStartGame}
              >
                <Text style={styles.primaryText}>START GAME</Text>
              </Pressable>
            ) : (
              me && (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => onToggleReady(!me.ready)}
                >
                  <Text style={styles.primaryText}>
                    {me.ready ? 'UNREADY' : 'READY'}
                  </Text>
                </Pressable>
              )
            )}

            <Pressable style={styles.cancelBtn} onPress={onLeave}>
              <Text style={styles.cancelText}>Leave Room</Text>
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
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '85%',
    maxWidth: 340,
    backgroundColor: '#18181b', // Dark surface
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#3f3f46',
    alignItems: 'center',
    shadowColor: '#4ade80', // Subtle green glow
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  headerBar: {
    width: 40,
    height: 4,
    backgroundColor: '#3f3f46',
    borderRadius: 2,
    marginBottom: 30,
  },
  animationWrapper: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  pulseCircle: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(74, 222, 128, 0.15)', // Low opacity green
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
  },
  spinnerCenter: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46',
    elevation: 5,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  subtext: {
    fontSize: 14,
    color: '#a1a1aa',
    textAlign: 'center',
    marginBottom: 24,
  },
  hostBadge: {
    marginRight: 6,
  },
  statusContainer: {
    width: '100%',
    backgroundColor: '#09090b', // Dark inset box
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  countText: {
    fontSize: 18,
    color: '#a1a1aa',
    fontWeight: '600',
    marginBottom: 12,
  },
  highlight: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  slotsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  slotDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  slotFilled: {
    backgroundColor: '#4ade80', // Bright Green
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  slotEmpty: {
    backgroundColor: '#27272a', // Dark Grey
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  actions: {
    width: '100%',
  },
  cancelBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46', // Neutral border
    backgroundColor: 'transparent',
  },
  cancelText: {
    color: '#ef4444', // Red text for "Leave" implies destructive action
    fontSize: 16,
    fontWeight: '600',
  },

  playerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#27272a',
  },

  readyBadge: {
    backgroundColor: '#14532d',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  notReadyBadge: {
    backgroundColor: '#450a0a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  playerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  playerName: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
    marginRight: 6,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 90,
    alignItems: 'center',
  },

  statusText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#ffffff',
  },

  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4ade80',
    marginBottom: 12,
    elevation: 3,
  },

  disabledBtn: {
    backgroundColor: '#3f3f46',
  },

  primaryText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
