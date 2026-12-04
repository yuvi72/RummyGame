import {
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  ScrollView,
} from 'react-native';
import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../navigators/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { handleSignUp } from '../database/UserServices';
import Snackbar from 'react-native-snackbar';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'SignUp'>;

const SUITS = ['♠', '♥', '♦', '♣'];

export default function Signup() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();

  const handleSignup1 = async () => {
    if (!username || !email || !password) {
      Snackbar.show({ text: 'All fields are required', duration: 2000, textColor: 'white', backgroundColor: '#7f1d1d' });
      return;
    }

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    const trimmedPass = password.trim();

    if (trimmedUsername.length < 2) {
      Snackbar.show({ text: 'Username must be at least 2 characters', duration: 2000, textColor: '#FFFFFF', backgroundColor: '#92400e' });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Snackbar.show({ text: 'Please enter a valid email address', duration: 2000, textColor: '#FFFFFF', backgroundColor: '#92400e' });
      return;
    }

    if (trimmedPass.length < 6) {
      Snackbar.show({ text: 'Password must be at least 6 characters', duration: 2000, textColor: '#FFFFFF', backgroundColor: '#92400e' });
      return;
    }

    try {
      const result = await handleSignUp(trimmedUsername, trimmedEmail, trimmedPass);
      if (!result) return;

      Snackbar.show({ text: 'Account created successfully!', duration: 2000, textColor: '#FFFFFF', backgroundColor: '#14532d' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      Snackbar.show({ text: message, duration: 2000, textColor: '#FFFFFF', backgroundColor: '#7f1d1d' });
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a0f" />

      {/* Decorative suit watermarks */}
      <View style={styles.suitGrid} pointerEvents="none">
        {Array.from({ length: 20 }).map((_, i) => (
          <Text key={i} style={[styles.suitChar, { opacity: 0.04 + (i % 3) * 0.02 }]}>
            {SUITS[i % 4]}
          </Text>
        ))}
      </View>

      <KeyboardAvoidingView
        behavior="padding"
        style={styles.keyboardView}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 16, 24),
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.suitRow}>
              <Text style={styles.suitAccent}>♠</Text>
              <Text style={styles.suitAccentRed}>♥</Text>
              <Text style={styles.suitAccentRed}>♦</Text>
              <Text style={styles.suitAccent}>♣</Text>
            </View>
            <Text style={styles.appName}>BaaziX</Text>
            <Text style={styles.appSub}>CARD GAME</Text>
          </View>

          {/* Form card */}
          <View style={styles.formCard}>
            <Text style={styles.formHeading}>Create Account</Text>
            <Text style={styles.formSubtitle}>Join the table and start playing</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>USERNAME</Text>
              <TextInput
                placeholder="Choose a username"
                placeholderTextColor="#3f3f46"
                value={username}
                onChangeText={setUsername}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
                style={[styles.input, focusedField === 'username' && styles.inputFocused]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                placeholder="Enter your email"
                placeholderTextColor="#3f3f46"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                style={[styles.input, focusedField === 'email' && styles.inputFocused]}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>PASSWORD</Text>
              <TextInput
                placeholder="Min. 6 characters"
                placeholderTextColor="#3f3f46"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                style={[styles.input, focusedField === 'password' && styles.inputFocused]}
              />
            </View>

            <TouchableOpacity
              style={styles.signupBtn}
              onPress={handleSignup1}
              activeOpacity={0.85}
            >
              <Text style={styles.signupBtnText}>CREATE ACCOUNT</Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.loginLink}
              onPress={() => navigation.replace('Login')}
              activeOpacity={0.7}
            >
              <Text style={styles.loginLinkText}>
                Already have an account?{' '}
                <Text style={styles.loginLinkHighlight}>Sign in</Text>
              </Text>
            </TouchableOpacity>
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
  suitGrid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 20,
    paddingHorizontal: 10,
  },
  suitChar: {
    fontSize: 40,
    color: '#ffffff',
    width: '20%',
    textAlign: 'center',
    marginVertical: 12,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  suitRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  suitAccent: {
    fontSize: 22,
    color: '#4ade80',
  },
  suitAccentRed: {
    fontSize: 22,
    color: '#f87171',
  },
  appName: {
    fontSize: 44,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 8,
  },
  appSub: {
    fontSize: 12,
    color: '#4ade80',
    letterSpacing: 6,
    fontWeight: '700',
    marginTop: -4,
  },
  formCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#111117',
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    borderColor: '#2d2d35',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 10,
  },
  formHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f4f4f5',
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 14,
    color: '#52525b',
    marginBottom: 28,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#0a0a0f',
    color: '#f4f4f5',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    fontSize: 15,
  },
  inputFocused: {
    borderColor: '#4ade80',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  signupBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#4ade80',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  signupBtnText: {
    color: '#052e16',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#27272a',
  },
  dividerText: {
    color: '#3f3f46',
    fontSize: 12,
    fontWeight: '600',
  },
  loginLink: {
    alignItems: 'center',
  },
  loginLinkText: {
    fontSize: 14,
    color: '#52525b',
  },
  loginLinkHighlight: {
    color: '#4ade80',
    fontWeight: '700',
  },
});