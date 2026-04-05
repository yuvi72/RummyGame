// ─────────────────────────────────────────────────────────────────────────────
// BettingPanel.tsx  —  Texas Hold'em Poker
//
// Renders the action buttons (Fold / Check / Call / Bet / Raise / All-in)
// at the bottom of the screen when it's the local player's turn.
//
// Rules enforced in the UI:
//   • "Check"  only shown when currentBet === player.currentBet (nothing to call)
//   • "Call"   only shown when there IS a bet outstanding; shows call amount
//   • "Bet"    only shown when currentBet === 0 (nobody has bet yet this round)
//   • "Raise"  only shown when currentBet > 0 (there is a bet to raise)
//   • "All-in" always shown (except when player has already folded)
//   • All buttons disabled when it is NOT this player's turn
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  Animated,
} from 'react-native';
import { RoomData } from '../Backend/schema';

type Props = {
  room: RoomData;
  myPlayerId: string;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onBet: (amount: number) => void;
  onRaise: (amount: number) => void;
  onAllIn: () => void;
};

export default function BettingPanel({
  room,
  myPlayerId,
  onFold,
  onCheck,
  onCall,
  onBet,
  onRaise,
  onAllIn,
}: Props) {
  const [raiseInput, setRaiseInput] = useState('');

  const isMyTurn = room.activePlayer === myPlayerId;
  const me = room.players[myPlayerId];

  if (!me || me.hasFolded || me.isAllIn) return null;

  const currentRoomBet = room.currentBet ?? 0;
  const myCurrentBet   = me.currentBet ?? 0;
  const myChips        = me.chips ?? 0;
  const minRaiseTotal  = currentRoomBet + (room.minRaise ?? currentRoomBet);

  const canCheck  = myCurrentBet === currentRoomBet;
  const canCall   = currentRoomBet > myCurrentBet;
  const canBet    = currentRoomBet === 0;
  const canRaise  = currentRoomBet > 0;
  const callAmount = Math.min(currentRoomBet - myCurrentBet, myChips);

  function handleBetOrRaise() {
    const parsed = parseInt(raiseInput, 10);
    if (isNaN(parsed) || parsed <= 0) return;

    if (canBet) {
      onBet(parsed);
    } else {
      onRaise(parsed);
    }
    setRaiseInput('');
  }

  return (
    <View style={styles.container}>

      {/* ── Chips display ─────────────────────────────────────────────── */}
      <View style={styles.chipsRow}>
        <Text style={styles.chipsLabel}>YOUR CHIPS</Text>
        <Text style={styles.chipsAmount}>{myChips.toLocaleString()}</Text>
        {currentRoomBet > 0 && (
          <>
            <Text style={styles.chipsLabel}>  |  TO CALL</Text>
            <Text style={[styles.chipsAmount, styles.callAmountText]}>
              {callAmount.toLocaleString()}
            </Text>
          </>
        )}
      </View>

      {/* ── Raise / Bet input row ──────────────────────────────────────── */}
      {(canBet || canRaise) && (
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, !isMyTurn && styles.inputDisabled]}
            keyboardType="number-pad"
            placeholder={
              canBet
                ? `Bet (min ${room.minRaise ?? room.blinds?.bigBlind ?? 20})`
                : `Raise to (min ${minRaiseTotal})`
            }
            placeholderTextColor="#52525b"
            value={raiseInput}
            onChangeText={setRaiseInput}
            editable={isMyTurn}
          />
          <ActionButton
            label={canBet ? 'BET' : 'RAISE'}
            onPress={handleBetOrRaise}
            disabled={!isMyTurn || raiseInput.length === 0}
            variant="accent"
          />
        </View>
      )}

      {/* ── Main action buttons ────────────────────────────────────────── */}
      <View style={styles.actionsRow}>

        {/* Fold — always available */}
        <ActionButton
          label="FOLD"
          onPress={onFold}
          disabled={!isMyTurn}
          variant="danger"
          flex={1}
        />

        {/* Check OR Call — mutually exclusive */}
        {canCheck ? (
          <ActionButton
            label="CHECK"
            onPress={onCheck}
            disabled={!isMyTurn}
            variant="ghost"
            flex={1}
          />
        ) : (
          <ActionButton
            label={`CALL  ${callAmount}`}
            onPress={onCall}
            disabled={!isMyTurn}
            variant="primary"
            flex={1}
          />
        )}

        {/* All-in */}
        <ActionButton
          label={`ALL IN  ${myChips}`}
          onPress={onAllIn}
          disabled={!isMyTurn || myChips === 0}
          variant="warning"
          flex={1}
        />

      </View>

      {/* ── "Not your turn" overlay message ───────────────────────────── */}
      {!isMyTurn && (
        <Text style={styles.waitingText}>
          Waiting for {room.players[room.activePlayer ?? '']?.userName ?? '...'}
        </Text>
      )}
    </View>
  );
}

// ── Reusable action button ────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'danger' | 'ghost' | 'accent' | 'warning';

function ActionButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
  flex,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
  flex?: number;
}) {
  const variantStyle: Record<ButtonVariant, object> = {
    primary: btnStyles.primary,
    danger:  btnStyles.danger,
    ghost:   btnStyles.ghost,
    accent:  btnStyles.accent,
    warning: btnStyles.warning,
  };

  const variantTextStyle: Record<ButtonVariant, object> = {
    primary: btnStyles.primaryText,
    danger:  btnStyles.dangerText,
    ghost:   btnStyles.ghostText,
    accent:  btnStyles.accentText,
    warning: btnStyles.warningText,
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={({ pressed }) => [
        btnStyles.base,
        variantStyle[variant],
        disabled && btnStyles.disabled,
        pressed && !disabled && btnStyles.pressed,
        flex !== undefined && { flex },
      ]}
    >
      <Text
        style={[
          btnStyles.label,
          variantTextStyle[variant],
          disabled && btnStyles.disabledLabel,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(10,10,14,0.96)',
    borderTopWidth: 1,
    borderTopColor: '#1e1e26',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    justifyContent: 'center',
  },
  chipsLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  chipsAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 0.5,
  },
  callAmountText: {
    color: '#4ade80',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#f4f4f5',
    fontSize: 15,
    fontWeight: '600',
  },
  inputDisabled: {
    opacity: 0.4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  waitingText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#3f3f46',
    fontWeight: '600',
    letterSpacing: 0.8,
  },
});

const btnStyles = StyleSheet.create({
  base: {
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  disabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  disabledLabel: {
    color: '#52525b',
  },

  // variants
  primary: {
    backgroundColor: '#166534',
    borderColor: '#16a34a',
  },
  primaryText: { color: '#bbf7d0' },

  danger: {
    backgroundColor: 'rgba(127,29,29,0.9)',
    borderColor: '#b91c1c',
  },
  dangerText: { color: '#fca5a5' },

  ghost: {
    backgroundColor: 'rgba(24,24,27,0.85)',
    borderColor: '#3f3f46',
  },
  ghostText: { color: '#a1a1aa' },

  accent: {
    backgroundColor: '#1e3a5f',
    borderColor: '#3b82f6',
  },
  accentText: { color: '#93c5fd' },

  warning: {
    backgroundColor: 'rgba(120,53,15,0.85)',
    borderColor: '#d97706',
  },
  warningText: { color: '#fde68a' },
});