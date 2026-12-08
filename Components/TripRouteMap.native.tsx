import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { SavedRoutePoint } from '../services/tripRouteService';

type Props = {
  route: SavedRoutePoint[];
};

export default function TripRouteMap({ route }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  // Reference used to adjust the map camera.
  const mapRef = React.useRef<MapView>(null);

  // Convert saved GPS points into map coordinates.
  const coordinates = route.map(point => ({
    latitude: point.latitude,
    longitude: point.longitude,
  }));

  // Handle trips without recorded GPS coordinates.
  if (coordinates.length === 0) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.message}>
          No GPS route recorded for this trip.
        </Text>
      </View>
    );
  }

  const start = coordinates[0];
  const end = coordinates[coordinates.length - 1];

  // Adjust the camera to display the entire route.
  const fitRoute = () => {
    if (coordinates.length > 1) {
      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: {
          top: 50,
          right: 50,
          bottom: 50,
          left: 50,
        },
        animated: false,
      });
    }
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: start.latitude,
          longitude: start.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        onMapReady={fitRoute}
        onLayout={fitRoute}
        scrollEnabled
        zoomEnabled
      >
        {/* Display the recorded driving route. */}
        <Polyline
          coordinates={coordinates}
          strokeColor={colors.accent}
          strokeWidth={4}
        />

        {/* Starting location. */}
        <Marker
          coordinate={start}
          title="Trip Start"
          pinColor="green"
        />

        {/* Ending location. */}
        {coordinates.length > 1 && (
          <Marker
            coordinate={end}
            title="Trip End"
            pinColor="red"
          />
        )}
      </MapView>

      <Text style={styles.caption}>
        {coordinates.length} recorded GPS coordinates
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    marginVertical: 14,
  },
  map: {
    width: '100%',
    height: 280,
    borderRadius: 8,
  },
  caption: {
    fontSize: 12,
    color: colors.secondaryText,
    textAlign: 'center',
    marginTop: 8,
  },
  placeholder: {
    height: 170,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 14,
    borderRadius: 8,
    padding: 16,
  },
  message: {
    fontSize: 14,
    color: colors.secondaryText,
    textAlign: 'center',
  },
});