/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { connectEmulators } from './src/services/firebaseConfig';

// Route Auth/Database/Functions to local emulators in dev (no-op in prod).
connectEmulators();

AppRegistry.registerComponent(appName, () => App);
