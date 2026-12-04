import React from 'react';
import { ActivityIndicator, View, StyleSheet, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';

// Your Context
// import { UserProvider, useUser } from './context/UserContext';

// Your Screens
import Signup from './src/Authentication/Signup';
import Login from './src/Authentication/Login';
import Playground from './src/Screens/Playground';
import Settings from './src/Screens/Settings';
import PrivacyPolicy from './src/Screens/PrivacyPolicy';
import DeleteAccount from './src/Screens/DeleteAccount';
import { UserProvider, useUser } from './src/context/UserContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RootStackParamList } from './src/navigators/types';
import Home from './src/Screens/Home';

const Stack = createNativeStackNavigator();

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'App'>;

const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={Login} />
    <Stack.Screen name="SignUp" component={Signup} />
  </Stack.Navigator>
);

const GameStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Home" component={Home} />
    <Stack.Screen name="Playground" component={Playground} />
    <Stack.Screen name="Settings" component={Settings} />
    <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicy} />
    <Stack.Screen name="DeleteAccount" component={DeleteAccount} />
  </Stack.Navigator>
);

const RootNavigator = () => {
  const { user, loading } = useUser();

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  return (
    <NavigationContainer key={user ? 'game' : 'auth'}>
      {user ? <GameStack /> : <AuthStack />}
    </NavigationContainer>
  );
};

function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <UserProvider>
        <RootNavigator />
      </UserProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default App;
