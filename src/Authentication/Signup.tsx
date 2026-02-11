import {
  Alert,
  Button,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../navigators/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { handleSignUp } from '../database/UserServices';
import Snackbar from 'react-native-snackbar';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'SignUp'>;

export default function Signup() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigation = useNavigation<NavigationProp>();

  const handleSignup1 = async () => {
    if (!username || !email || !password) {
      Snackbar.show({
        text: 'All fields are required ',
        duration: 2000,
        textColor: 'white',
        backgroundColor: 'rgba(156, 25, 25, 1)',
      });
      return;
    }

    // ------ Added Validations (No logic changed) --------
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    const trimmedPass = password.trim();

    if (trimmedUsername.length < 2) {
      Snackbar.show({
        text: 'User name must be at least 2 characters',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Snackbar.show({
        text: 'Please enter a valid email address',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });

      return;
    }

    if (trimmedPass.length < 6) {
      Snackbar.show({
        text: 'Password must be at least 6 characters long',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });

      return;
    }
    // ----------------------------------------------------

    try {
      const result = await handleSignUp(
        trimmedUsername,
        trimmedEmail,
        trimmedPass,
      );

      if (!result) {
        return;
      }

      // Alert.alert('Success', 'User Registered Successfully');
      Snackbar.show({
        text: 'User Registered Successfully',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#16A34A',
      });

      navigation.navigate('Home');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong';
      Snackbar.show({
        text: message,
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#DC2626',
      });
      // Alert.alert('Error', message);
      console.error('❌ handleSignup error:', err);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <Text style={styles.appName}>Rummy Game</Text>

        <View style={styles.formContainer}>
          <Text style={styles.heading}>Welcome here 👋</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>User Name</Text>
            <TextInput
              placeholder="Enter your username"
              placeholderTextColor="#888"
              value={username}
              onChangeText={setUsername}
              style={styles.input}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              placeholder="Enter your email"
              placeholderTextColor="#888"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              placeholder="Enter your password"
              placeholderTextColor="#888"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={styles.input}
            />
          </View>

          <TouchableOpacity style={styles.signpBtn} onPress={handleSignup1}>
            <Text style={styles.signpBtnText}>Signup</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.signupContainer}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.signupText}>
              Registered Already? <Text style={styles.signupLink}>Login</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9f9f9',
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  keyboardView: {
    width: '100%',
    alignItems: 'center',
  },
  appName: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1a73e8',
    textAlign: 'center',
    marginBottom: 20,
  },
  formContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  heading: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 24,
    textAlign: 'center',
  },
  inputContainer: {
    marginTop: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
    color: '#555',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fafafa',
  },
  signpBtn: {
    backgroundColor: '#1a73e8',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  signpBtnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  signupContainer: {
    marginTop: 18,
    alignItems: 'center',
  },
  signupText: {
    fontSize: 15,
    color: '#555',
  },
  signupLink: {
    color: '#1a73e8',
    fontWeight: '600',
  },
});
