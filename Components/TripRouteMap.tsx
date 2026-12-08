import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { SavedRoutePoint } from '../services/tripRouteService';

type Props = {
  route: SavedRoutePoint[];
};

// Fallback component for platforms without native maps.
export default function TripRouteMap({ route }: Props) {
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

const styles = StyleSheet.create({
  container: {
    minHeight: 170,
    backgroundColor: '#F5F5F5',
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
    color: '#333333',
  },
  message: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
  },
});