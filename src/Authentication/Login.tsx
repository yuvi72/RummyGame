import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
  StatusBar,
  ScrollView,
} from 'react-native';
import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigators/types';
import { handleLogin } from '../database/UserServices';
import { useUser } from '../context/UserContext';
import Snackbar from 'react-native-snackbar';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

const SUITS = ['♠', '♥', '♦', '♣'];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const navigation = useNavigation<NavigationProp>();
  const { setUser } = useUser();
  const insets = useSafeAreaInsets();

  const handleLogin1 = async () => {
    if (!email || !password) {
      Snackbar.show({
        text: 'Please enter email and password',
        duration: 2000,
        textColor: 'white',
        backgroundColor: '#7f1d1d',
      });
      return;
    }

    try {
      const loggedInUser = await handleLogin(email.trim(), password);
      if (!loggedInUser) {
        return;
      }
      setUser(loggedInUser);
    } catch (error) {
      console.log('handleLogin1 error:', error);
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
            <Text style={styles.formHeading}>Welcome Back</Text>
            <Text style={styles.formSubtitle}>Sign in to continue playing</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                placeholder="Enter your email"
                placeholderTextColor="#3f3f46"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                style={[
                  styles.input,
                  focusedField === 'email' && styles.inputFocused,
                ]}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>PASSWORD</Text>
              <TextInput
                placeholder="Enter your password"
                placeholderTextColor="#3f3f46"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                style={[
                  styles.input,
                  focusedField === 'password' && styles.inputFocused,
                ]}
              />
            </View>

            <TouchableOpacity
              style={styles.loginBtn}
              onPress={handleLogin1}
              activeOpacity={0.85}
            >
              <Text style={styles.loginBtnText}>LOGIN</Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.signupBtn}
              onPress={() => navigation.replace('SignUp')}
              activeOpacity={0.7}
            >
              <Text style={styles.signupBtnText}>
                New here?{' '}
                <Text style={styles.signupLink}>Create an account</Text>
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
    marginBottom: 36,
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
    marginBottom: 20,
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
  loginBtn: {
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
  loginBtnText: {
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
  signupBtn: {
    alignItems: 'center',
  },
  signupBtnText: {
    fontSize: 14,
    color: '#52525b',
  },
  signupLink: {
    color: '#4ade80',
    fontWeight: '700',
  },
});