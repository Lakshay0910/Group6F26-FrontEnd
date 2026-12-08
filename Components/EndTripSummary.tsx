import BackButton from './BackButton';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';

import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';

export type TripSummary = {
  id: number;
  started_at: string;
  ended_at: string | null;
  driving_score?: number | null;
  distance_km?: number | null;
  max_speed_kmh?: number | null;
  harsh_braking_count?: number | null;
  rapid_acceleration_count?: number | null;
  sudden_movement_count?: number | null;
  valid_gps_samples?: number | null;
};

type Props = {
  trip: TripSummary;
  onDashboard: () => void;
};

export default function EndTripSummary({
  trip,
  onDashboard,
}: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const start = new Date(trip.started_at);

  const end = trip.ended_at
    ? new Date(trip.ended_at)
    : null;

  const validDates =
    !Number.isNaN(start.getTime()) &&
    end !== null &&
    !Number.isNaN(end.getTime()) &&
    end.getTime() >= start.getTime();

  const duration =
    validDates && end
      ? Math.round(
          (end.getTime() - start.getTime()) / 60000
        )
      : null;

  const score =
    typeof trip.driving_score === 'number' &&
    Number.isFinite(trip.driving_score) &&
    trip.driving_score >= 0 &&
    trip.driving_score <= 100
      ? trip.driving_score
      : null;

  const distance =
    typeof trip.distance_km === 'number' &&
    Number.isFinite(trip.distance_km) &&
    trip.distance_km >= 0
      ? trip.distance_km
      : null;

  const maxSpeed =
    typeof trip.max_speed_kmh === 'number' &&
    Number.isFinite(trip.max_speed_kmh) &&
    trip.max_speed_kmh >= 0 &&
    trip.max_speed_kmh <= 200
      ? trip.max_speed_kmh
      : null;

  const events = [
    {
      label: 'Speeding',
      count: null,
    },
    {
      label: 'Harsh braking',
      count: trip.harsh_braking_count,
    },
    {
      label: 'Rapid acceleration',
      count: trip.rapid_acceleration_count,
    },
    {
      label: 'Sudden movements',
      count: trip.sudden_movement_count,
    },
    {
      label: 'Sharp turns',
      count: null,
    },
  ];

  const validCount = (
    value: number | null | undefined
  ) =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0;

  const hasEnoughData =
    score !== null &&
    distance !== null &&
    duration !== null &&
    (trip.valid_gps_samples ?? 0) >= 10 &&
    distance >= 0.5 &&
    validCount(trip.harsh_braking_count) &&
    validCount(trip.rapid_acceleration_count);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      {/* Trip information */}
      <View style={styles.card}>
        <Text style={styles.heading}>
          Trip information
        </Text>

        <Text style={styles.row}>
          Duration:{' '}
          {duration !== null
            ? `${duration} min`
            : 'Unavailable'}
        </Text>

        <Text style={styles.row}>
          Distance:{' '}
          {distance !== null
            ? `${distance.toFixed(2)} km`
            : 'Unavailable'}
        </Text>

        <Text style={styles.row}>
          Maximum speed:{' '}
          {maxSpeed !== null
            ? `${maxSpeed.toFixed(1)} km/h`
            : 'Unavailable'}
        </Text>
      </View>

      {/* Final driving score */}
      <View style={styles.card}>
        <Text style={styles.heading}>
          Final driving score
        </Text>

        {score !== null ? (
          <>
            <Text style={styles.score}>
              {Math.round(score)}
              <Text style={styles.scoreTotal}>
                {' / 100'}
              </Text>
            </Text>

            <View style={styles.progressBackground}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${score}%` },
                ]}
              />
            </View>
          </>
        ) : (
          <Text style={styles.muted}>
            Score unavailable due to insufficient
            driving data.
          </Text>
        )}
      </View>

      {/* Detected driving events */}
      <View style={styles.card}>
        <Text style={styles.heading}>
          Driving events
        </Text>

        {events.map(event => (
          <View
            style={styles.eventRow}
            key={event.label}
          >
            <Text style={styles.eventName}>
              {event.label}
            </Text>

            <Text style={styles.eventCount}>
              {validCount(event.count)
                ? event.count
                : 'Unavailable'}
            </Text>
          </View>
        ))}
      </View>

      {/* Driving performance feedback */}
      <View style={styles.card}>
        <Text style={styles.heading}>
          Driving feedback
        </Text>

        {!hasEnoughData ? (
          <Text style={styles.muted}>
            Insufficient driving data is available
            to provide a complete score and
            performance summary.
          </Text>
        ) : (
          <>
            <Text style={styles.row}>
              {(trip.harsh_braking_count ?? 0) > 0
                ? 'Try braking more gradually.'
                : 'No harsh braking events detected.'}
            </Text>

            <Text style={styles.row}>
              {(trip.rapid_acceleration_count ?? 0) > 0
                ? 'Try accelerating more smoothly.'
                : 'No rapid acceleration events detected.'}
            </Text>

            <Text style={styles.row}>
              {!validCount(trip.sudden_movement_count)
                ? 'Sudden movement data is unavailable.'
                : (trip.sudden_movement_count ?? 0) > 0
                  ? 'Avoid sudden movements while driving.'
                  : 'No sudden movements detected.'}
            </Text>
          </>
        )}

        <Text style={styles.muted}>
          Sharp-turn detection is currently
          unavailable. Take turns gradually
          and safely.
        </Text>

        <Text style={styles.muted}>
          Speed-limit detection is currently
          unavailable.
        </Text>
      </View>

      {/* Return to dashboard */}
      <BackButton text="Return to Dashboard" onPress={onDashboard} />
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },

  heading: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },

  row: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 10,
  },

  score: {
    fontSize: 40,
    fontWeight: 'bold',
    color: colors.text,
  },

  scoreTotal: {
    fontSize: 16,
    color: colors.secondaryText,
  },

  progressBackground: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },

  progressFill: {
    height: 8,
    backgroundColor: colors.primary,
    borderRadius: 4,
  },

  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  eventName: {
    color: colors.text,
    fontSize: 14,
  },

  eventCount: {
    color: colors.text,
    fontSize: 14,
    fontWeight: 'bold',
  },

  muted: {
    fontSize: 14,
    color: colors.secondaryText,
    lineHeight: 21,
    marginBottom: 10,
  },

  button: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 6,
    alignItems: 'center',
  },

  buttonText: {
    color: colors.primaryText,
    fontWeight: 'bold',
    fontSize: 15,
  },
});
