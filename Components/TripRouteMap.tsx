import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { SavedRoutePoint } from '../services/tripRouteService';

type Props = {
  route: SavedRoutePoint[];
};

// Fallback component for platforms without native maps.
export default function TripRouteMap({ route }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.container}>
      {route.length === 0 ? (
        <Text style={styles.message}>
          No GPS route recorded for this trip.
        </Text>
      ) : (
        <>
          <Text style={styles.title}>
            GPS route recorded
          </Text>

          <Text style={styles.message}>
            {route.length} recorded GPS coordinates
          </Text>

          <Text style={styles.message}>
            Interactive route maps are available on
            the mobile application.
          </Text>
        </>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    minHeight: 170,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 14,
    borderRadius: 8,
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  message: {
    fontSize: 14,
    color: colors.secondaryText,
    textAlign: 'center',
  },
});