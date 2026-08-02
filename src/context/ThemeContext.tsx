import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ThemeColors {
  background: string;
  text: string;
  card: string;
  border: string;
  primary: string;
  secondary: string;
  subtext: string;
  surfaceHover: string;
  accent: string;
  danger: string;
}

interface ThemeContextData {
  isDarkMode: boolean;
  toggleTheme: () => void;
  colors: ThemeColors;
}

// Aligned with desktop CSS variables
const lightColors: ThemeColors = {
  background: '#f8f9fa',
  text: '#1a1a2e',
  card: '#ffffff',
  border: '#e8e8ed',
  primary: '#007AFF',
  secondary: '#6c757d',
  subtext: '#8e8e93',
  surfaceHover: '#f2f2f7',
  accent: '#fbbf24',
  danger: '#ef4444',
};

const darkColors: ThemeColors = {
  background: '#0d0d0f',
  text: '#f5f5f7',
  card: '#1c1c1e',
  border: '#2c2c2e',
  primary: '#0a84ff',
  secondary: '#98989d',
  subtext: '#6c6c70',
  surfaceHover: '#2c2c2e',
  accent: '#fbbf24',
  danger: '#ff453a',
};

const ThemeContext = createContext<ThemeContextData>({} as ThemeContextData);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const storedTheme = await AsyncStorage.getItem('theme');
      if (storedTheme === 'dark') {
        setIsDarkMode(true);
      }
    } catch (error) {
      console.error('Failed to load theme', error);
    }
  };

  const toggleTheme = async () => {
    try {
      const newMode = !isDarkMode;
      setIsDarkMode(newMode);
      await AsyncStorage.setItem('theme', newMode ? 'dark' : 'light');
    } catch (error) {
      console.error('Failed to save theme', error);
    }
  };

  const colors = isDarkMode ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
