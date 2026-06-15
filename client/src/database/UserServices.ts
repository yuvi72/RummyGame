import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth'; // Import globally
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

      // Alert.alert('That email address is already in use!');
    }
    console.error(error);
  }
};

export const handleLogin = async (email: string, password: string) => {
  try {
    const userCredential = await auth().signInWithEmailAndPassword(
      email,
      password,
    );

    const { uid } = userCredential.user;

    // Fetch the username from Firestore
    const userDoc = await firestore().collection('users').doc(uid).get();
    console.log("🚀 ~ handleLogin ~ userDoc:", userDoc)

    if (userDoc.exists) {
      const userData = userDoc.data();
      // console.log("🚀 ~ handleLogin ~ userData:", userData)
      // console.log('Welcome back, ' + userData?.username);

      const finalUser = {
        uid:uid,
        username:userData?.username,
        ...userData
      };
      console.log(`welcome back ${finalUser.username} ji`);
      return finalUser;
    }
  } catch (error) {
    console.log("error in login", error);
     Snackbar.show({
        text: 'Invalid email or password',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#DC2626',
      });

    
    
  }
};
