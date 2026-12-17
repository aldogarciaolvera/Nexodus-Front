import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Geist_400Regular, Geist_500Medium, Geist_700Bold } from '@expo-google-fonts/geist';
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, AppState, AppStateStatus } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Constants from 'expo-constants';

import { AllTransactionsScreen } from './src/features/finance/AllTransactionsScreen';
import { SettingsScreen } from './src/features/settings/SettingsScreen';
import { LoginScreen } from './src/features/auth/LoginScreen';
import { RegisterScreen } from './src/features/auth/RegisterScreen';
import { AllTasksScreen } from './src/features/tasks/AllTasksScreen';
import { CreateRoutineScreen } from './src/features/gym/CreateRoutineScreen';
import { ActiveWorkoutScreen } from './src/features/gym/ActiveWorkoutScreen';
import { CreateJournalEntryScreen } from './src/features/journal/CreateJournalEntryScreen';
import { MainCarouselScreen } from './src/features/navigation/MainCarouselScreen';
import { GlobalAlert } from './src/components/GlobalAlert';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { useAuthStore } from './src/store/authStore';
import { queryClient } from './src/services/queryClient';
import { ThemeProvider, useTheme } from './src/utils/ThemeContext';
import { useOTAUpdates } from './src/hooks/useOTAUpdates';
import { RootStackParamList } from './src/utils/navigation';
import { requestNotificationPermissions } from './src/utils/notifications';

const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return <MainCarouselScreen />;
}

function AppInner() {
  const { isAuthenticated, initialize, updateLastActive } = useAuthStore();
  const [isReady, setIsReady] = useState(false);
  const theme = useTheme();
  const { isDarkMode } = theme;
  
  // Hook for OTA updates
  useOTAUpdates();

  useEffect(() => {
    const initAppPermissions = async () => {
      try {
        if (Constants.appOwnership !== 'expo') {
          await requestNotificationPermissions();
        }
      } catch (e) {
        if (__DEV__) {
          console.warn('Error al inicializar permisos de notificación:', e);
        }
      }
    };
    
    initAppPermissions();
    initialize().finally(() => setIsReady(true));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        updateLastActive();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [updateLastActive]);

  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  const AppTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: theme.colors.obsidian,
    },
  };

  if (!fontsLoaded || !isReady) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.obsidian, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.colors.neonCyan} />
      </View>
    );
  }

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: theme.colors.obsidian }}>
      <NavigationContainer theme={AppTheme}>
        <StatusBar style={isDarkMode ? "light" : "dark"} />
        <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.obsidian } }}>
          {isAuthenticated ? (
            <>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen name="CreateJournalEntry" component={CreateJournalEntryScreen} />
              <Stack.Screen name="CreateRoutine" component={CreateRoutineScreen} />
              <Stack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen} />
              <Stack.Screen name="AllTransactions" component={AllTransactionsScreen} />
              <Stack.Screen name="AllTasks" component={AllTasksScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AppInner />
          <GlobalAlert />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
