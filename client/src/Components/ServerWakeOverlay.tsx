// ─────────────────────────────────────────────────────────────────────────────
// ServerWakeOverlay.tsx — a small top banner shown while the backend is waking
// from a cold start, so a slow first request reads as "waking" not "frozen".
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { subscribeWaking } from '../services/serverStatus';

export default function ServerWakeOverlay() {
  const [waking, setWaking] = useState(false);

  useEffect(() => subscribeWaking(setWaking), []);

  if (!waking) return null;

  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.banner}>
        <ActivityIndicator size="small" color="#4ade80" />
        <Text style={styles.text}>Waking up server… first request can take ~30s</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: 52,
    zIndex: 1000,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15,31,23,0.96)',
    borderWidth: 1,
    borderColor: '#1c4334',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  text: {
    color: '#d1fae5',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
