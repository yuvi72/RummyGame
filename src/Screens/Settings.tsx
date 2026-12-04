import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
import Snackbar from 'react-native-snackbar';

import { RootStackParamList } from '../navigators/types';
import { useUser } from '../context/UserContext';
import { handleSignOut } from '../database/UserServices';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Settings'>;

export default function Settings() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const onConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await handleSignOut();
      setConfirmSignOut(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to sign out';
      Snackbar.show({
        text: message,
        duration: 2500,
        textColor: '#ffffff',
        backgroundColor: '#7f1d1d',
      });
    } finally {
      setSigningOut(false);
    }
  };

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
        <Text style={styles.headerTitle}>SETTINGS</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
      >
        {/* Account summary */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {(user?.username?.[0] || user?.email?.[0] || 'P').toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {user?.username || 'Player'}
            </Text>
            {user?.email ? (
              <Text style={styles.profileEmail}>{user.email}</Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.sectionLabel}>GENERAL</Text>

        {/* Privacy Policy */}
        <Pressable
          onPress={() => navigation.navigate('PrivacyPolicy')}
          style={({ pressed }) => [
            styles.optionCard,
            pressed && styles.optionPressed,
          ]}
        >
          <View style={styles.optionLeft}>
            <View style={styles.iconBadge}>
              <Text style={styles.iconText}>♠</Text>
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionTitle}>Privacy Policy</Text>
              <Text style={styles.optionSub}>
                Data usage, storage, and game rules
              </Text>
            </View>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        {/* Sign Out */}
        <Pressable
          onPress={() => setConfirmSignOut(true)}
          style={({ pressed }) => [
            styles.optionCard,
            pressed && styles.optionPressed,
          ]}
        >
          <View style={styles.optionLeft}>
            <View style={styles.iconBadge}>
              <Text style={styles.iconText}>♣</Text>
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionTitle}>Sign Out</Text>
              <Text style={styles.optionSub}>
                Log out of your BaaziX account on this device
              </Text>
            </View>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Text style={[styles.sectionLabel, styles.dangerSectionLabel]}>
          DANGER ZONE
        </Text>

        {/* Delete Account */}
        <Pressable
          onPress={() => navigation.navigate('DeleteAccount')}
          style={({ pressed }) => [
            styles.optionCard,
            styles.dangerCard,
            pressed && styles.optionPressed,
          ]}
        >
          <View style={styles.optionLeft}>
            <View style={[styles.iconBadge, styles.dangerBadge]}>
              <Text style={[styles.iconText, styles.dangerIcon]}>!</Text>
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={[styles.optionTitle, styles.dangerTitle]}>
                Delete Account
              </Text>
              <Text style={styles.optionSub}>
                Permanently erase your account and profile data
              </Text>
            </View>
          </View>
          <Text style={[styles.chevron, styles.dangerIcon]}>›</Text>
        </Pressable>

        <Text style={styles.versionTag}>BaaziX · v1.0</Text>
      </ScrollView>

      {/* Sign Out confirmation modal */}
      <Modal
        transparent
        visible={confirmSignOut}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => !signingOut && setConfirmSignOut(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>SIGN OUT</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to sign out of BaaziX?
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                disabled={signingOut}
                onPress={() => setConfirmSignOut(false)}
                style={({ pressed }) => [
                  styles.modalBtn,
                  styles.cancelBtn,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>

              <Pressable
                disabled={signingOut}
                onPress={onConfirmSignOut}
                style={({ pressed }) => [
                  styles.modalBtn,
                  styles.confirmBtn,
                  pressed && { opacity: 0.85 },
                ]}
              >
                {signingOut ? (
                  <ActivityIndicator size="small" color="#052e16" />
                ) : (
                  <Text style={styles.confirmBtnText}>Sign Out</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    letterSpacing: 3,
  },
  headerSpacer: {
    width: 68,
  },
  content: {
    padding: 20,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111117',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2d2d35',
    marginBottom: 28,
    gap: 14,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    borderWidth: 1,
    borderColor: '#4ade80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#4ade80',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: '#f4f4f5',
    fontSize: 17,
    fontWeight: '700',
  },
  profileEmail: {
    color: '#71717a',
    fontSize: 13,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1.8,
    marginBottom: 10,
    marginLeft: 4,
  },
  dangerSectionLabel: {
    marginTop: 18,
    color: '#991b1b',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111117',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    marginBottom: 12,
  },
  dangerCard: {
    borderColor: '#450a0a',
    backgroundColor: '#140c0e',
  },
  optionPressed: {
    opacity: 0.78,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
    marginRight: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  iconText: {
    fontSize: 17,
    color: '#4ade80',
    fontWeight: '700',
  },
  dangerIcon: {
    color: '#f87171',
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    color: '#f4f4f5',
    fontSize: 15,
    fontWeight: '700',
  },
  dangerTitle: {
    color: '#fca5a5',
  },
  optionSub: {
    color: '#71717a',
    fontSize: 12,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    color: '#52525b',
    fontWeight: '600',
  },
  versionTag: {
    textAlign: 'center',
    color: '#3f3f46',
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginTop: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#111117',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2d2d35',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#f4f4f5',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 10,
  },
  modalMessage: {
    color: '#71717a',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#27272a',
  },
  cancelBtnText: {
    color: '#d4d4d8',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBtn: {
    backgroundColor: '#4ade80',
  },
  confirmBtnText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '700',
  },
});
