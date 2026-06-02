# 🎰 Rummy Game

A modern, feature-rich **Rummy card game** application built with React Native. This cross-platform mobile application brings the classic Rummy card game to iOS and Android devices with real-time multiplayer capabilities and a sleek user interface.

## 📋 Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Available Scripts](#available-scripts)
- [Contributing](#contributing)
- [License](#license)

## 🎯 Project Overview

Rummy Game is a cross-platform mobile application that allows users to play the classic Rummy card game with friends and players worldwide. The application features user authentication, real-time database synchronization, and an intuitive UI built with modern React Native components.

The game combines:
- **Seamless Authentication**: Secure user login and registration
- **Real-time Multiplayer**: Firebase-powered real-time game state management
- **Beautiful UI**: Smooth animations and gestures for an engaging experience
- **Cross-Platform**: Native support for both iOS and Android platforms

## ✨ Features

- 🔐 **User Authentication**: Secure sign-up and login with Firebase Authentication
- 🎴 **Real-time Gameplay**: Live multiplayer game sessions with Firebase Realtime Database
- 📱 **Cross-Platform**: Native implementation for both iOS and Android
- 🎨 **Rich UI Components**: Custom dropdowns, snackbars, and smooth animations
- ✋ **Gesture Support**: Advanced gesture handling for card interactions
- 🔄 **State Management**: Context API for efficient state management
- 🎬 **Smooth Animations**: React Native Reanimated for fluid visual effects
- 📊 **Firestore Integration**: Cloud-based data persistence and synchronization
- 🎨 **Skia Graphics**: High-performance 2D graphics rendering
- ⚡ **Fast Refresh**: Hot reload for rapid development

## 🛠️ Tech Stack

### Core Framework
- **[React Native](https://reactnative.dev)** `v0.82.1` - Cross-platform mobile framework
- **[React](https://react.dev)** `v19.1.1` - UI library and component framework
- **[TypeScript](https://www.typescriptlang.org/)** `v5.8.3` - Type-safe JavaScript

### Navigation
- **[@react-navigation/native](https://reactnavigation.org/)** `v7.1.26` - Navigation framework
- **[@react-navigation/native-stack](https://reactnavigation.org/)** `v7.9.0` - Stack-based navigation
- **[react-native-gesture-handler](https://docs.swmansion.com/react-native-gesture-handler/)** `v2.29.1` - Gesture detection and handling
- **[react-native-screens](https://docs.swmansion.com/react-native-screens/)** `v4.19.0` - Native screen management

### Backend & Database
- **[@react-native-firebase/app](https://rnfirebase.io/)** `v23.7.0` - Firebase core module
- **[@react-native-firebase/auth](https://rnfirebase.io/auth/usage)** `v23.7.0` - Firebase Authentication
- **[@react-native-firebase/database](https://rnfirebase.io/database/usage)** `v23.7.0` - Firebase Realtime Database
- **[@react-native-firebase/firestore](https://rnfirebase.io/firestore/usage)** `v23.7.0` - Cloud Firestore integration

### UI & Animation
- **[@shopify/react-native-skia](https://shopify.github.io/react-native-skia/)** `v2.6.2` - GPU-accelerated 2D graphics
- **[react-native-reanimated](https://docs.swmansion.com/react-native-reanimated/)** `v4.3.0` - Powerful animation library
- **[react-native-element-dropdown](https://www.npmjs.com/package/react-native-element-dropdown)** `v2.12.4` - Custom dropdown component
- **[react-native-snackbar](https://www.npmjs.com/package/react-native-snackbar)** `v2.9.0` - Toast notifications
- **[react-native-safe-area-context](https://docs.swmansion.com/react-native-safe-area-context/)** `v5.5.2` - Safe area handling

### Performance & Development
- **[react-native-worklets](https://docs.swmansion.com/react-native-worklets/)** `v0.8.1` - High-performance worklets
- **[@babel/core](https://babeljs.io/)** `v7.25.2` - JavaScript transpiler
- **[Metro](https://facebook.github.io/metro/)** - React Native JavaScript bundler
- **[Jest](https://jestjs.io/)** `v29.6.3` - Testing framework
- **[ESLint](https://eslint.org/)** `v8.19.0` - Code quality tool
- **[Prettier](https://prettier.io/)** `v2.8.8` - Code formatter

### Platform-Specific Tools
- **Ruby Bundler** & **CocoaPods** - iOS dependency management
- **Gradle** - Android build system
- **@react-native-community/cli** `v20.0.0` - CLI for running and building the app

## 🏗️ Architecture

The application follows a modular architecture with the following structure:

```
RummyGame/
├── src/
│   ├── Authentication/        # Login and Signup screens
│   ├── Screens/              # Game screens (Home, Playground)
│   ├── context/              # Context API for state management (UserContext)
│   ├── navigators/           # Navigation configuration and types
│   └── components/           # Reusable UI components
├── android/                  # Android-specific code
├── ios/                      # iOS-specific code
├── __tests__/                # Test files
├── assets/                   # Images, fonts, and static assets
├── App.tsx                   # Root component with navigation setup
├── package.json              # Project dependencies and scripts
└── tsconfig.json             # TypeScript configuration
```

### Navigation Flow

```
RootNavigator
├── AuthStack (if user is not authenticated)
│   ├── Login
│   └── SignUp
└── GameStack (if user is authenticated)
    ├── Home
    └── Playground
```

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** >= 20 (specified in package.json engines)
- **npm** or **Yarn** package manager
- **Java Development Kit (JDK)** 11+ for Android development
- **Android Studio** with Android SDK for Android development
- **Xcode** 14+ for iOS development
- **CocoaPods** for iOS dependency management
- **Ruby** for iOS build tooling

For detailed environment setup, refer to [React Native Environment Setup](https://reactnative.dev/docs/environment-setup).

## 🚀 Installation

### Step 1: Clone the Repository

```bash
git clone https://github.com/yuvi-unthinkable/RummyGame.git
cd RummyGame
```

### Step 2: Install Dependencies

Using npm:
```bash
npm install
```

Or using Yarn:
```bash
yarn install
```

### Step 3: iOS Setup (if building for iOS)

Install CocoaPods dependencies:

First, install the Ruby bundler:
```bash
bundle install
```

Then, install CocoaPods:
```bash
bundle exec pod install
```

### Step 4: Configure Firebase (Optional)

If Firebase configuration is needed, ensure your Firebase credentials are properly set up in both the Android and iOS native modules.

## 🎮 Getting Started

### Step 1: Start Metro Dev Server

Start the Metro bundler (JavaScript build tool):

Using npm:
```bash
npm start
```

Or using Yarn:
```bash
yarn start
```

### Step 2: Build and Run Your App

With Metro running, open a new terminal and choose your platform:

#### Android

Using npm:
```bash
npm run android
```

Or using Yarn:
```bash
yarn android
```

The app will build and launch on your connected Android device or emulator.

#### iOS

Using npm:
```bash
npm run ios
```

Or using Yarn:
```bash
yarn ios
```

The app will build and launch in the iOS Simulator.

### Step 3: Develop

Edit `App.tsx` or files in the `src/` directory to make changes. The app will automatically reload via [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

**Force Reload:**
- **Android**: Press `R` twice or select "Reload" from the Dev Menu (`Ctrl + M` / `Cmd + M`)
- **iOS**: Press `R` in the iOS Simulator

## 📂 Project Structure

```
src/
├── Authentication/
│   ├── Login.tsx             # Login screen component
│   └── Signup.tsx            # Sign-up screen component
├── Screens/
│   ├── Home.tsx              # Home/Lobby screen
│   ├── Playground.tsx        # Main game playground screen
│   └── ...                   # Other game screens
├── context/
│   └── UserContext.tsx       # User authentication context
├── navigators/
│   ├── types.ts              # Navigation type definitions
│   └── ...                   # Navigator configurations
├── components/
│   └── ...                   # Reusable UI components
└── types/
    └── ...                   # TypeScript type definitions
```

## 🔧 Available Scripts

In the project directory, you can run:

### Development

```bash
npm start              # Start Metro dev server
npm run android        # Build and run on Android
npm run ios            # Build and run on iOS
```

### Code Quality

```bash
npm run lint           # Run ESLint
npm test               # Run Jest tests
```

### Production

Build commands can be run from Android Studio or Xcode for production releases.

## 🧪 Testing

Run the test suite:

```bash
npm test
```

Tests are configured with Jest and can be added in the `__tests__/` directory.

## 💡 Development Tips

- **Hot Reload**: Changes to JavaScript files automatically reload thanks to Metro's Fast Refresh
- **Dev Menu**: 
  - Android: `Ctrl/Cmd + M` or shake device
  - iOS: `Cmd + D` or shake device
- **Chrome DevTools**: Connected to Metro to debug JavaScript
- **Type Safety**: Use TypeScript for better development experience
- **Code Formatting**: Run Prettier for consistent code style

## 📖 Learn More

To learn more about the technologies used:

- [React Native Documentation](https://reactnative.dev/docs/getting-started)
- [React Navigation Guide](https://reactnavigation.org/docs/getting-started)
- [Firebase React Native Documentation](https://rnfirebase.io/)
- [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Shopify Skia for React Native](https://shopify.github.io/react-native-skia/)

## 🆘 Troubleshooting

### Metro doesn't start
```bash
npm start -- --reset-cache
```

### Android build issues
```bash
cd android
./gradlew clean
cd ..
npm run android
```

### iOS build issues
```bash
cd ios
rm -rf Pods
cd ..
bundle exec pod install
npm run ios
```

### Firebase connection issues
Ensure your Firebase configuration files are correctly placed in the native project directories.

## 📝 License

This project is currently unlicensed. Please see the repository for more details.

## 👤 Author

- **GitHub**: [@yuvi-unthinkable](https://github.com/yuvi-unthinkable)

---

**Happy Gaming! 🎰🎴**

For issues, questions, or contributions, please open an issue or pull request on the [GitHub repository](https://github.com/yuvi-unthinkable/RummyGame).
