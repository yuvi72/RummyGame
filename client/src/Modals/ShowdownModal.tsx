// ─────────────────────────────────────────────────────────────────────────────
// ShowdownModal.tsx  —  Texas Hold'em Poker
//
// Shown when the game reaches 'ended' status.
// Displays each non-folded player's hand, their hand description,
// and highlights the winner(s).
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { RoomData } from '../../../shared/types/schema';

type Props = {
  visible: boolean;
  room: RoomData;
  onNewGame: () => void;
  onMainMenu: () => void;
};

export default function ShowdownModal({
  visible,
  room,
  onNewGame,
  onMainMenu,
}: Props) {
  if (!room.result) return null;

  const { winnersByPot, reason, endedBy } = room.result;
  const mainPot = winnersByPot[0];

  // Build a flat set of winning player IDs for quick lookup
  const winnerIds = new Set(mainPot?.winners ?? []);

  // Headline text depending on how the game ended
  const headline =
    reason === 'all-folded'
      ? `Everyone folded — ${mainPot?.winnerNames[0]} wins!`
      : reason === 'manual-end'
      ? `Game ended by ${endedBy}`
      : mainPot?.winners.length === 1
      ? `${mainPot.winnerNames[0]} wins!`
      : `Split pot — ${mainPot?.winnerNames.join(' & ')}!`;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>

          {/* ── Trophy icon ───────────────────────────────────────────── */}
          <View style={styles.iconWrap}>
            <Text style={styles.iconText}>♠</Text>
          </View>

          {/* ── Headline ──────────────────────────────────────────────── */}
          <Text style={styles.headline}>SHOWDOWN</Text>
          <Text style={styles.subheadline}>{headline}</Text>

          {/* ── Pot amount ────────────────────────────────────────────── */}
          {mainPot && (
            <View style={styles.potBadge}>
              <Text style={styles.potLabel}>POT</Text>
              <Text style={styles.potAmount}>
                {mainPot.potAmount.toLocaleString()} chips
              </Text>
            </View>
          )}

          <View style={styles.divider} />

          {/* ── Player results ────────────────────────────────────────── */}
          <ScrollView
            style={styles.playerList}
            showsVerticalScrollIndicator={false}
          >
            {Object.entries(room.players)
              .filter(([_, p]) => !p.hasFolded)
              .map(([pid, player]) => {
                const isWinner = winnerIds.has(pid);

                // Find this player's hand description from the result
                const handDesc =
                  winnersByPot.find(pot => pot.winners.includes(pid))
                    ?.handDescription ?? '';

                return (
                  <View
                    key={pid}
                    style={[
                      styles.playerRow,
                      isWinner && styles.playerRowWinner,
                    ]}
                  >
                    {/* Winner crown */}
                    {isWinner && (
                      <Text style={styles.crown}>♚</Text>
                    )}

                    <View style={styles.playerInfo}>
                      <Text
                        style={[
                          styles.playerName,
                          isWinner && styles.playerNameWinner,
                        ]}
                      >
                        {player.userName}
                      </Text>
                      {handDesc ? (
                        <Text style={styles.handDesc}>{handDesc}</Text>
                      ) : null}
                    </View>

                    {/* Chip delta */}
                    <View style={styles.chipInfo}>
                      <Text style={styles.chipCount}>
                        {player.chips.toLocaleString()}
                      </Text>
                      <Text style={styles.chipLabel}>chips</Text>
                    </View>
                  </View>
                );
              })}

            {/* Folded players (collapsed) */}
            {Object.entries(room.players)
              .filter(([_, p]) => p.hasFolded)
              .map(([pid, player]) => (
                <View key={pid} style={[styles.playerRow, styles.foldedRow]}>
                  <Text style={styles.foldedBadge}>FOLDED</Text>
                  <Text style={styles.foldedName}>{player.userName}</Text>
                  <Text style={styles.chipCount}>
                    {player.chips.toLocaleString()}
                  </Text>
                </View>
              ))}
          </ScrollView>

          <View style={styles.divider} />

          {/* ── Buttons ───────────────────────────────────────────────── */}
          <View style={styles.btnRow}>
            <Pressable
              style={({ pressed }) => [
                styles.btn,
                styles.ghostBtn,
                pressed && { opacity: 0.7 },
              ]}
              onPress={onMainMenu}
            >
              <Text style={styles.ghostBtnText}>MENU</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                pressed && { opacity: 0.85 },
              ]}
              onPress={onNewGame}
            >
              <Text style={styles.primaryBtnText}>NEW HAND</Text>
            </Pressable>
          </View>

        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '90%',
    maxWidth: 380,
    backgroundColor: '#0f0f14',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2d2d35',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    elevation: 16,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(74,222,128,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconText: {
    fontSize: 30,
    color: '#4ade80',
  },
  headline: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f4f4f5',
    letterSpacing: 3,
    marginBottom: 6,
  },
  subheadline: {
    fontSize: 14,
    color: '#a1a1aa',
    textAlign: 'center',
    marginBottom: 14,
    lineHeight: 20,
  },
  potBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(74,222,128,0.08)',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.2)',
    marginBottom: 16,
  },
  potLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4ade80',
    letterSpacing: 1.5,
  },
  potAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: '#1e1e26',
    marginVertical: 14,
  },
  playerList: {
    width: '100%',
    maxHeight: 240,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    gap: 8,
  },
  playerRowWinner: {
    backgroundColor: 'rgba(20,83,45,0.6)',
    borderColor: '#16a34a',
  },
  crown: {
    fontSize: 18,
    color: '#fbbf24',
  },
  playerInfo: {
    flex: 1,
  },
  playerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e4e4e7',
  },
  playerNameWinner: {
    color: '#4ade80',
  },
  handDesc: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
    fontStyle: 'italic',
  },
  chipInfo: {
    alignItems: 'flex-end',
  },
  chipCount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  chipLabel: {
    fontSize: 9,
    color: '#52525b',
    letterSpacing: 0.8,
  },
  foldedRow: {
    opacity: 0.45,
  },
  foldedBadge: {
    fontSize: 8,
    fontWeight: '800',
    color: '#71717a',
    letterSpacing: 1.2,
    borderWidth: 1,
    borderColor: '#3f3f46',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  foldedName: {
    flex: 1,
    fontSize: 13,
    color: '#52525b',
    marginLeft: 6,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  primaryBtn: {
    backgroundColor: '#14532d',
    borderColor: '#16a34a',
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#bbf7d0',
    letterSpacing: 1.5,
  },
  ghostBtn: {
    backgroundColor: 'transparent',
    borderColor: '#27272a',
  },
  ghostBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1.5,
  },
});