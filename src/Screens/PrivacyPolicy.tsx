import React from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RootStackParamList } from '../navigators/types';

type NavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'PrivacyPolicy'
>;

const POLICY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'When you create a BaaziX account, we collect your chosen username, email address, and authentication identifier via Firebase Authentication and Cloud Firestore. During multiplayer sessions, temporary room metadata and active turn/card state are synced via Firebase Realtime Database.',
  },
  {
    title: '2. How We Use Your Information',
    body: 'Your account information is used solely to authenticate you, display your player name at the table, manage virtual chip balances, and synchronize real-time multiplayer Rummy matches. We do not sell your personal information to third parties.',
  },
  {
    title: '3. Virtual Chips & Fair Play',
    body: 'BaaziX uses virtual game chips purely for entertainment. There is no real-money wagering, cash deposits, or monetary payouts inside the app.',
  },
  {
    title: '4. Data Storage & Security',
    body: 'Authentication credentials and player data are stored using Google Firebase services with encrypted transit (HTTPS/TLS) and security rules restricting access to authorized sessions.',
  },
  {
    title: '5. Account & Data Deletion',
    body: 'You can permanently delete your BaaziX account and associated profile record at any time directly inside the app via Settings → Delete Account. Once deleted, your authentication record and user profile are permanently removed.',
  },
  {
    title: '6. Contact Us',
    body: 'If you have questions about this Privacy Policy or need assistance with account deletion, contact us at yuvrajtripathi7020@gmail.com.',
  },
];

export default function PrivacyPolicy() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a0f" />

      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 12) + 8 },
        ]}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>PRIVACY POLICY</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>BaaziX Privacy Policy</Text>
          <Text style={styles.heroSub}>Last updated: December 2026</Text>
        </View>

        {POLICY_SECTIONS.map(section => (
          <View key={section.title} style={styles.card}>
            <Text style={styles.cardTitle}>{section.title}</Text>
            <Text style={styles.cardBody}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e26',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  backText: {
    color: '#4ade80',
    fontSize: 14,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#f4f4f5',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  headerSpacer: {
    width: 68,
  },
  content: {
    padding: 20,
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#111117',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2d2d35',
  },
  heroTitle: {
    color: '#4ade80',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  heroSub: {
    color: '#71717a',
    fontSize: 12,
  },
  card: {
    backgroundColor: '#111117',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  cardTitle: {
    color: '#f4f4f5',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  cardBody: {
    color: '#a1a1aa',
    fontSize: 13,
    lineHeight: 20,
  },
});
