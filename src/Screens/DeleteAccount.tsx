import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Snackbar from 'react-native-snackbar';

import { RootStackParamList } from '../navigators/types';
import { useUser } from '../context/UserContext';
import { handleDeleteAccount } from '../database/UserServices';

type NavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'DeleteAccount'
>;

export default function DeleteAccount() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canDelete =
    password.trim().length > 0 &&
    confirmText.trim().toUpperCase() === 'DELETE' &&
    !submitting;

  const onDelete = async () => {
    if (!canDelete) return;

    setSubmitting(true);
    try {
      await handleDeleteAccount(password);
      Snackbar.show({
        text: 'Your account has been permanently deleted.',
        duration: 2500,
        textColor: '#ffffff',
        backgroundColor: '#14532d',
      });
    } catch (err: any) {
      let message = err instanceof Error ? err.message : 'Failed to delete account';
      if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
        message = 'Incorrect password. Please try again.';
      }
      Snackbar.show({
        text: message,
        duration: 3000,
        textColor: '#ffffff',
        backgroundColor: '#7f1d1d',
      });
    } finally {
      setSubmitting(false);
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
          disabled={submitting}
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>DELETE ACCOUNT</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.keyboardView}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
        >
          <View style={styles.warningCard}>
            <View style={styles.warningIconCircle}>
              <Text style={styles.warningIcon}>!</Text>
            </View>
            <Text style={styles.warningTitle}>Permanent Action</Text>
            <Text style={styles.warningText}>
              Deleting your account ({user?.email || user?.username || 'current user'}) permanently removes:
            </Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletItem}>• Your login credentials</Text>
              <Text style={styles.bulletItem}>• Your username and profile</Text>
              <Text style={styles.bulletItem}>• Your virtual chip balance</Text>
            </View>
            <Text style={styles.warningFootnote}>
              This action cannot be undone.
            </Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.label}>CURRENT PASSWORD</Text>
            <TextInput
              placeholder="Enter your password to verify"
              placeholderTextColor="#52525b"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              editable={!submitting}
              style={styles.input}
            />

            <Text style={styles.label}>TYPE "DELETE" TO CONFIRM</Text>
            <TextInput
              placeholder="DELETE"
              placeholderTextColor="#52525b"
              autoCapitalize="characters"
              value={confirmText}
              onChangeText={setConfirmText}
              editable={!submitting}
              style={styles.input}
            />

            <Pressable
              disabled={!canDelete}
              onPress={onDelete}
              style={({ pressed }) => [
                styles.deleteBtn,
                !canDelete && styles.deleteBtnDisabled,
                pressed && canDelete && { opacity: 0.85 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text
                  style={[
                    styles.deleteBtnText,
                    !canDelete && styles.deleteBtnTextDisabled,
                  ]}
                >
                  DELETE MY ACCOUNT
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    letterSpacing: 2,
  },
  headerSpacer: {
    width: 68,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  warningCard: {
    backgroundColor: '#140c0e',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#7f1d1d',
  },
  warningIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  warningIcon: {
    color: '#f87171',
    fontSize: 20,
    fontWeight: '900',
  },
  warningTitle: {
    color: '#fca5a5',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  warningText: {
    color: '#d4d4d8',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 10,
  },
  bulletList: {
    gap: 4,
    marginBottom: 12,
  },
  bulletItem: {
    color: '#a1a1aa',
    fontSize: 13,
  },
  warningFootnote: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: '#111117',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2d2d35',
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  input: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#0a0a0f',
    color: '#f4f4f5',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    fontSize: 15,
    marginBottom: 18,
  },
  deleteBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  deleteBtnDisabled: {
    backgroundColor: '#27272a',
  },
  deleteBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  deleteBtnTextDisabled: {
    color: '#52525b',
  },
});
