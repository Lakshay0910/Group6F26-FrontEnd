import React from 'react';
import { Pressable, Text } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

// Shared navigation button with contrast in both appearance modes.
export default function BackButton({ text, onPress }: { text: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.backButtonBackground, marginBottom: 24 }}>
      <Text style={{ fontSize: 15, color: colors.backButtonText, fontWeight: '600' }}>‹  {text}</Text>
    </Pressable>
  );
}
