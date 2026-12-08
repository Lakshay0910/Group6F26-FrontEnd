import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import { useColorScheme } from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  lightColors,
  darkColors,
  type AppearanceMode,
  type ThemeColors,
} from './colors';

// Key used to save the appearance preference locally
const STORAGE_KEY = 'drivewise_appearance';

// Define the values available to all components
type ThemeContextType = {
  appearance: AppearanceMode;
  setAppearance: (mode: AppearanceMode) => Promise<void>;
  isDark: boolean;
  colors: ThemeColors;
  themeLoading: boolean;
};

// Create the shared theme context
const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined
);

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Detect the phone's current appearance
  const systemScheme = useColorScheme();

  // Follow the phone settings by default
  const [appearance, setAppearanceState] =
    useState<AppearanceMode>('system');

  const [themeLoading, setThemeLoading] = useState(true);

  // Restore the saved preference when the app starts
  useEffect(() => {
    const loadAppearance = async () => {
      try {
        const savedAppearance =
          await AsyncStorage.getItem(STORAGE_KEY);

        if (
          savedAppearance === 'light' ||
          savedAppearance === 'dark' ||
          savedAppearance === 'system'
        ) {
          setAppearanceState(savedAppearance);
        }
      } catch (error) {
        console.error('Failed to load appearance:', error);
      } finally {
        setThemeLoading(false);
      }
    };

    loadAppearance();
  }, []);

  // Update and save the user's selected appearance
  const setAppearance = async (mode: AppearanceMode) => {
    setAppearanceState(mode);

    try {
      await AsyncStorage.setItem(STORAGE_KEY, mode);
    } catch (error) {
      console.error('Failed to save appearance:', error);
    }
  };

  // Determine whether dark mode should be enabled
  const isDark =
    appearance === 'system'
      ? systemScheme === 'dark'
      : appearance === 'dark';

  // Select the appropriate colour palette
  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        appearance,
        setAppearance,
        isDark,
        colors,
        themeLoading,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// Custom hook for accessing the theme from any component
export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      'useTheme must be used within a ThemeProvider'
    );
  }

  return context;
}