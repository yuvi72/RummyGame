import React from 'react';
import { Pressable, Text, StyleSheet, Platform, View } from 'react-native';

type GameButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
};

export function GameButton({
  title,
  onPress,
  disabled = false,
  danger = false,
  variant,
}: GameButtonProps) {
  const resolvedVariant = variant ?? (danger ? 'danger' : 'primary');

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={({ pressed }) => [
        styles.button,
        resolvedVariant === 'primary' && styles.primary,
        resolvedVariant === 'danger' && styles.danger,
        resolvedVariant === 'ghost' && styles.ghost,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {/* Inner highlight line at top */}
      {!disabled && resolvedVariant === 'primary' && (
        <View style={styles.topHighlight} pointerEvents="none" />
      )}
      <Text
        style={[
          styles.text,
          resolvedVariant === 'danger' && styles.dangerText,
          resolvedVariant === 'ghost' && styles.ghostText,
          disabled && styles.disabledText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    width: '100%',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
    position: 'relative',
  },

  primary: {
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#2d2d3e',
    ...Platform.select({
      ios: {
        shadowColor: '#4ade80',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: { elevation: 4 },
    }),
  },

  danger: {
    backgroundColor: '#1a0808',
    borderWidth: 1,
    borderColor: '#7f1d1d',
    ...Platform.select({
      ios: {
        shadowColor: '#ef4444',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },

  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#2d2d3e',
  },

  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 1,
  },

  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.975 }],
  },

  disabled: {
    backgroundColor: '#111118',
    borderColor: '#1e1e26',
    opacity: 0.45,
  },

  text: {
    color: '#e4e4f0',
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },

  dangerText: {
    color: '#fca5a5',
  },

  ghostText: {
    color: '#71717a',
  },

  disabledText: {
    color: '#3f3f46',
  },
});