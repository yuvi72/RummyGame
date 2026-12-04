import firestore from '@react-native-firebase/firestore';
import auth, { EmailAuthProvider } from '@react-native-firebase/auth'; // Import globally
import Snackbar from 'react-native-snackbar';

export const handleSignUp = async (
  username: string,
  email: string,
  password: string,
) => {
  try {
    // 1. Create user in Firebase Auth
    const userCredential = await auth().createUserWithEmailAndPassword(
      email,
      password,
    );
    const { uid } = userCredential.user;
    // 2. Store the username and extra data in Firestore
    await firestore().collection('users').doc(uid).set({
      username: username,
      email: email,
      chips: 1000, // Initial game chips
      createdAt: firestore.FieldValue.serverTimestamp(),
    });

    console.log('User account created & data stored!');
    return uid;
  } catch (error: any) {
    if (error.code === 'auth/email-already-in-use') {
      Snackbar.show({
        text: 'That email address is already in use!',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return undefined;
    }
    throw new Error(error?.message || 'Failed to create account');
  }
};

export const handleLogin = async (email: string, password: string) => {
  try {
    const userCredential = await auth().signInWithEmailAndPassword(
      email.trim(),
      password,
    );

    const { uid, email: authEmail } = userCredential.user;

    // Fetch the username from Firestore
    const userDoc = await firestore().collection('users').doc(uid).get();

    if (userDoc.exists()) {
      const userData = userDoc.data();

      return {
        uid,
        email: authEmail ?? email.trim(),
        username: userData?.username ?? '',
        ...userData,
      };
    }

    return {
      uid,
      email: authEmail ?? email.trim(),
      username: '',
    };
  } catch (error: any) {
    const message =
      error?.code === 'auth/network-request-failed'
        ? 'Network error. Please check your connection.'
        : 'Invalid email or password';
    Snackbar.show({
      text: message,
      duration: 2000,
      textColor: '#FFFFFF',
      backgroundColor: '#DC2626',
    });
    return null;
  }
};

export const handleSignOut = async () => {
  await auth().signOut();
};

export const handleDeleteAccount = async (password: string) => {
  const currentUser = auth().currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('No authenticated user found. Please sign in again.');
  }

  const credential = EmailAuthProvider.credential(currentUser.email, password);
  await currentUser.reauthenticateWithCredential(credential);

  // Delete Firestore user doc while auth token is still valid, then delete auth account.
  await firestore().collection('users').doc(currentUser.uid).delete();
  await currentUser.delete();
};
