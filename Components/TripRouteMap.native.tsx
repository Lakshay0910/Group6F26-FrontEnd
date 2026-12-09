import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { SavedRoutePoint } from '../services/tripRouteService';

type Props = {
  route: SavedRoutePoint[];
  live?: boolean;
};

export default function TripRouteMap({
  route,
  live = false,
}: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);

  const coordinates = route.map(point => ({
    latitude: point.latitude,
    longitude: point.longitude,
  }));

  const start = coordinates[0];
  const end = coordinates[coordinates.length - 1];

  const latitude = end?.latitude;
  const longitude = end?.longitude;

  // Follow the latest GPS position during an active trip.
  useEffect(() => {
    if (!live || !mapReady ||
        latitude === undefined ||
        longitude === undefined) {
      return;
    }

    mapRef.current?.animateCamera(
      {
        center: {
          latitude,
          longitude,
        },
      },
      { duration: 500 }
    );
  }, [live, mapReady, latitude, longitude]);

  // Display the complete route for completed trips.
  const fitRoute = () => {
    if (!live && coordinates.length > 1) {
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

  if (coordinates.length === 0) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.message}>
          {live
            ? 'Waiting for GPS location...'
            : 'No GPS route recorded for this trip.'}
        </Text>
      </View>
    );
  }

  return (
    <View>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: live ? end.latitude : start.latitude,
          longitude: live ? end.longitude : start.longitude,
          latitudeDelta: live ? 0.005 : 0.02,
          longitudeDelta: live ? 0.005 : 0.02,
        }}
        onMapReady={() => {
          setMapReady(true);
          fitRoute();
        }}
        onLayout={fitRoute}
        scrollEnabled
        zoomEnabled
      >
        {coordinates.length > 1 && (
          <Polyline
            coordinates={coordinates}
            strokeColor={colors.accent}
            strokeWidth={5}
          />
        )}

        <Marker
          coordinate={start}
          title="Start location"
          pinColor="green"
        />

        {live ? (
          <Marker
            coordinate={end}
            title="Current location"
            pinColor="blue"
          />
        ) : (
          coordinates.length > 1 && (
            <Marker
              coordinate={end}
              title="End location"
              pinColor="red"
            />
          )
        )}
      </MapView>

      <Text style={styles.message}>
        {coordinates.length} recorded GPS coordinates
      </Text>

      {live && (
        <Text style={styles.message}>
          Live GPS tracking enabled
        </Text>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    map: {
      width: '100%',
      height: 280,
      borderRadius: 8,
      marginVertical: 12,
    },
    placeholder: {
      minHeight: 170,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 8,
      padding: 16,
    },
    message: {
      fontSize: 14,
      color: colors.secondaryText,
      textAlign: 'center',
      marginTop: 8,
    },
  });