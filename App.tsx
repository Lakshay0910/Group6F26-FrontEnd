import Svg, { Circle } from 'react-native-svg';
import BackButton from './Components/BackButton';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged
} from 'firebase/auth';
import { auth } from './firebaseConfig';

import DriverProfile from './Components/DriverProfile';
import AccountSettings from './Components/AccountSettings';
import EndTripSummary, {
  type TripSummary,
} from './Components/EndTripSummary';

import React, { useEffect, useState, useRef } from 'react';
import type { LocationSubscription } from 'expo-location';

import {
  requestLocationPermission,
  createGPSStats,
  startGPSTracking,
  stopGPSTracking,
} from './services/locationService';

import type { GPSStats } from './services/locationService';
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';
import {
  createMotionStats,
  requestMotionPermission,
  startMotionTracking,
  stopMotionTracking,
} from './services/motionService';

import {
  getTripRoute,
  type SavedRoutePoint,
} from './services/tripRouteService';

import type {
  MotionStats,
  MotionSubscription,
} from './services/motionService';

import { calculateDrivingScore } from './services/drivingScoreService';
import DrivingRewards from './Components/DrivingRewards';
import InsuranceBenefits from './Components/InsuranceBenefits';
import TripRouteMap from './Components/TripRouteMap';
import { ThemeProvider, useTheme } from './theme/ThemeContext';
import type { ThemeColors } from './theme/colors';
import { TRIPS_API_URL } from "./config/api";

// Use theme-aware colours while retaining Lakshay's original score thresholds.
function scoreColor(value: number | null, colors: ThemeColors) {
  if (value === null || !Number.isFinite(value)) return colors.secondaryText;
  return value >= 90 ? colors.success : value >= 84 ? colors.warning : colors.error;
}

function ScoreRing({ value }: { value: number | null }) {
  const { colors } = useTheme();
  const styles = useAppStyles();
  const circumference = 2 * Math.PI * 83;
  const available = value !== null && Number.isFinite(value);
  const progress = available ? Math.max(0, Math.min(100, value!)) : 0;
  const color = scoreColor(value, colors);
  return (
    <View accessible accessibilityLabel={available ? `Driving score ${value} out of 100` : 'No driving score available'}
      style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={200} height={200} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
        <Circle cx={100} cy={100} r={83} stroke={colors.border} strokeWidth={12} fill="none" />
        {progress > 0 && <Circle cx={100} cy={100} r={83} stroke={color} strokeWidth={12}
          fill="none" strokeLinecap="round" strokeDasharray={[circumference, circumference]}
          strokeDashoffset={circumference * (1 - progress / 100)} rotation={-90} originX={100} originY={100} />}
      </Svg>
      <Text style={{ fontSize: 48, fontWeight: '700', color }}>{available ? value : 'N/A'}</Text>
      <Text style={styles.muted}>{available ? 'out of 100' : 'No score yet'}</Text>
    </View>
  );
}

type Page =
  | 'login'
  | 'register'
  | 'driver'
  | 'active'
  | 'history'
  | 'details'
  | 'analytics'
  | 'links'
  | 'parent'
  | 'rewards'
  | 'profile'
  | 'settings'
  | 'summary';

type Trip = {
  id: number;
  savedDistance?: number | null;
  savedBraking?: number | null;
  savedAcceleration?: number | null;
  startedAt?: string;
  endedAt?: string;
  date: string;
  start: string;
  end: string;
  minutes: number;
  distance: number;
  score: number | null;
  speeding: number;
  braking: number;
  acceleration: number;
};
const DEMO_TRIPS: Trip[] = [
  { id: 1, date: 'Nov 2, 2026', start: '8:15 AM', end: '8:43 AM', minutes: 28, distance: 18.4, score: 88, speeding: 1, braking: 0, acceleration: 1 },
  { id: 2, date: 'Nov 1, 2026', start: '5:40 PM', end: '6:15 PM', minutes: 35, distance: 22.1, score: 82, speeding: 1, braking: 1, acceleration: 1 },
  { id: 3, date: 'Nov 1, 2026', start: '8:05 AM', end: '8:27 AM', minutes: 22, distance: 12.6, score: 90, speeding: 0, braking: 0, acceleration: 1 },
  { id: 4, date: 'Oct 30, 2026', start: '6:10 PM', end: '6:29 PM', minutes: 19, distance: 9.8, score: 84, speeding: 1, braking: 1, acceleration: 0 },
  { id: 5, date: 'Oct 29, 2026', start: '8:20 AM', end: '8:45 AM', minutes: 25, distance: 14.1, score: 86, speeding: 0, braking: 0, acceleration: 1 },
];

const calculateAverage = (tripList: Trip[]): number | null => {

  // Exclude trips with insufficient GPS data.
  const scoredTrips = tripList.filter(
    (trip): trip is Trip & { score: number } =>
      trip.score !== null
  );

  // Return null when no valid scores are available.
  if (scoredTrips.length === 0) return null;

  // Calculate the average using valid scores only.
  const total = scoredTrips.reduce(
    (sum, trip) => sum + trip.score,
    0
  );

  return Math.round(total / scoredTrips.length);
};

function Button({ text, onPress, outline = false }: { text: string; onPress: () => void; outline?: boolean }) { const styles = useAppStyles();
  return <Pressable onPress={onPress} style={[styles.button, outline && styles.outlineButton]}><Text style={[styles.buttonText, outline && styles.outlineButtonText]}>{text}</Text></Pressable>;
}
function Section({ children }: { children: React.ReactNode }) { const styles = useAppStyles(); return <View style={styles.section}>{children}</View>; }
function Box({ children }: { children: React.ReactNode }) { const styles = useAppStyles(); return <View style={styles.card}>{children}</View>; }
function Heading({ children }: { children: React.ReactNode }) { const styles = useAppStyles(); return <Text style={styles.sectionTitle}>{children}</Text>; }
function Field({ title, value, onChange, placeholder, secure = false }: { title: string; value: string; onChange: (text: string) => void; placeholder: string; secure?: boolean }) { const styles = useAppStyles();
  return <View style={{ marginBottom: 19 }}><Text style={styles.label}>{title}</Text><TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={styles.placeholder.color} secureTextEntry={secure} autoCapitalize={title === 'Email' || title === 'Parent email' ? 'none' : 'sentences'} style={styles.input} /></View>;
}
function TabBar({ page, navigate, parent }: { page: Page; navigate: (p: Page) => void; parent: boolean }) { const styles = useAppStyles();
  const tabs: { page: Page; label: string; symbol: string }[] = parent ? [{ page: 'parent', label: 'Home', symbol: '⌂' }, { page: 'links', label: 'Links', symbol: '↗' }] : [
    { page: 'driver', label: 'Home', symbol: '⌂' }, { page: 'history', label: 'Trips', symbol: '☷' }, { page: 'analytics', label: 'Analytics', symbol: '▥' }, { page: 'links', label: 'Links', symbol: '↗' }
  ];
  return <View style={styles.tabs}>{tabs.map(t => <Pressable key={t.label} onPress={() => navigate(t.page)} style={[styles.tab, (page === t.page || (page === 'active' && t.page === 'driver') || (page === 'details' && t.page === 'history')) && styles.activeTab]}><Text style={styles.tabSymbol}>{t.symbol}</Text><Text style={styles.tabLabel}>{t.label}</Text></Pressable>)}</View>;
}
export default function App() {
  return (
    <ThemeProvider>
      <DriveWiseApp />
    </ThemeProvider>
  );
}
function DriveWiseApp() {
  const { colors, isDark, themeLoading } = useTheme();
  const styles = useAppStyles();
  const [page, setPage] = useState<Page>('login');
  const mainScrollRef =
    useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [completedTrip, setCompletedTrip] =
    useState<TripSummary | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [parent, setParent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(true);
  const [approved, setApproved] = useState(true);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [scoreCardWidth, setScoreCardWidth] = useState(300);
  const [scorePage, setScorePage] = useState(0);
  useEffect(() => { if (page === 'driver') setScorePage(0); }, [page]);
  const today = new Date();

  // Start of the current week (Monday)
  const weekStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - ((today.getDay() + 6) % 7)
  );

  // Start of the current month
  const monthStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    1
  );

  // Convert the trip's date into a Date object
  // Prepare completed trips for history and dashboard calculations.
  const completedTrips = trips
    .map(trip => ({
      ...trip,

      // Use the original backend timestamp when available.
      // Fall back to the formatted date for older demo trips.
      tripDate: new Date(trip.startedAt ?? trip.date),
    }))

    // Exclude trips with invalid timestamps.
    .filter(trip => !isNaN(trip.tripDate.getTime()))

    // Sort trips from newest to oldest.
    .sort((a, b) => {
      return b.tripDate.getTime() - a.tripDate.getTime();
    });






  const recentScore = completedTrips.length > 0
    ? completedTrips[0].score
    : null;

  const weeklyScore = calculateAverage(
    completedTrips.filter(
      trip => trip.tripDate >= weekStart && trip.tripDate <= today
    )
  );

  const monthlyScore = calculateAverage(
    completedTrips.filter(
      trip => trip.tripDate >= monthStart && trip.tripDate <= today
    )
  );
  const [chosen, setChosen] = useState<Trip>(DEMO_TRIPS[0]);
  // GPS coordinates retrieved for the selected trip.
const [tripRoute, setTripRoute] = useState<SavedRoutePoint[]>([]);

// Track whether the route is being retrieved.
const [routeLoading, setRouteLoading] = useState(false);

// Store any errors encountered while retrieving the route.
const [routeError, setRouteError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  // Stores GPS statistics for displaying live trip information.
  const [gpsStats, setGpsStats] = useState<GPSStats>(
    createGPSStats()
  );

  // Stores the latest GPS statistics without waiting for a re-render.
  const gpsStatsRef = useRef<GPSStats>(createGPSStats());

  // Stores the active GPS subscription so we can stop it later.
  const gpsSubscription = useRef<LocationSubscription | null>(null);

  // Prevents multiple simultaneous Start Trip or End Trip requests.
  const tripRequestPending = useRef(false);
  const [range, setRange] = useState<'Last 7 days' | 'All trips'>('Last 7 days');

  // Stores motion statistics for the live trip screen.
  const [motionStats, setMotionStats] = useState<MotionStats>(
    createMotionStats()
  );

  // Stores the latest motion statistics.
  const motionStatsRef = useRef<MotionStats>(
    createMotionStats()
  );

  // Stores the active motion sensor subscription.
  const motionSubscription = useRef<MotionSubscription | null>(
    null
  );

  // Indicates whether motion sensors are available and enabled.
  const [motionEnabled, setMotionEnabled] = useState(false);

  // Calculate the beginning of the last seven calendar days.
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  // Filter completed trips based on the selected date range.
  const filteredTrips = range === 'Last 7 days'
    ? completedTrips.filter(trip => trip.tripDate >= sevenDaysAgo)
    : completedTrips;

  // Calculate the total distance of the filtered trips.
  const filteredDistance = filteredTrips.reduce(
    (total, trip) => total + trip.distance,
    0
  );

  //firebase authentication check

  // Load saved trips for the authenticated driver.
  useEffect(() => {
    let requestVersion = 0;
    let disposed = false;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        const version = ++requestVersion;

        setIsAuthenticated(!!user);
        setTrips([]);
        setCompletedTrip(null);
        setHistoryError('');

        if (!user) {
          setParent(false);
          setPage('login');
          setHistoryLoading(false);
          setAuthLoading(false);
          return;
        }

        setPage('driver');
        setHistoryLoading(true);

        try {
          const token = await user.getIdToken();

          const response = await fetch(
            `${TRIPS_API_URL}/history`,
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.message || "Unable to retrieve trips."
            );
          }

          const savedTrips: Trip[] = data.trips.map(
            (savedTrip: TripSummary) => {
              const startDate = new Date(
                savedTrip.started_at
              );

              const endDate = new Date(
                savedTrip.ended_at ??
                savedTrip.started_at
              );

              return {
                id: Number(savedTrip.id),

                startedAt: startDate.toISOString(),
                endedAt: endDate.toISOString(),

                date: startDate.toLocaleDateString(
                  "en-US",
                  {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }
                ),

                start: startDate.toLocaleTimeString(
                  "en-US",
                  {
                    hour: "numeric",
                    minute: "2-digit",
                  }
                ),

                end: endDate.toLocaleTimeString(
                  "en-US",
                  {
                    hour: "numeric",
                    minute: "2-digit",
                  }
                ),

                minutes: Math.max(
                  0,
                  Math.floor(
                    (
                      endDate.getTime() -
                      startDate.getTime()
                    ) / 60000
                  )
                ),

                distance: savedTrip.distance_km ?? 0,
                savedDistance: savedTrip.distance_km ?? null,
                savedBraking: savedTrip.harsh_braking_count ?? null,
                savedAcceleration: savedTrip.rapid_acceleration_count ?? null,
                score: savedTrip.driving_score ?? null,

                speeding: 0,

                braking:
                  savedTrip.harsh_braking_count ?? 0,

                acceleration:
                  savedTrip.rapid_acceleration_count ?? 0,
              };
            }
          );

          if (
            !disposed &&
            version === requestVersion &&
            auth.currentUser?.uid === user.uid
          ) {
            setTrips(savedTrips);

            console.log(
              "Saved trips loaded from PostgreSQL:",
              savedTrips.length
            );
          }

        } catch (error) {
          console.error("Trip history error:", error);

          if (!disposed && version === requestVersion) {
            setHistoryError(
              "Unable to load saved trip history."
            );
          }

        } finally {
          if (!disposed && version === requestVersion) {
            setHistoryLoading(false);
            setAuthLoading(false);
          }
        }
      }
    );

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);


  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [started]);
  const totalKm = trips.reduce((sum, t) => sum + t.distance, 0);
  // Only include trips that have enough data to receive a score.
  const scoredTrips = trips.filter(
    (trip): trip is Trip & { score: number } =>
      trip.score !== null
  );

  // Calculate the average of valid driving scores.
  const score = scoredTrips.length > 0
    ? Math.round(
      scoredTrips.reduce(
        (sum, trip) => sum + trip.score,
        0
      ) / scoredTrips.length
    )
    : null;
  const events = { speeding: trips.reduce((s, t) => s + t.speeding, 0), braking: trips.reduce((s, t) => s + t.braking, 0), acceleration: trips.reduce((s, t) => s + t.acceleration, 0) };
  const sumAvailable = (
    values: (number | null | undefined)[]
  ): number | null => {
    const available = values.filter(
      (value): value is number =>
        typeof value === 'number' &&
        Number.isFinite(value)
    );

    return available.length > 0
      ? available.reduce((sum, value) => sum + value, 0)
      : null;
  };

  const recordedDistance = sumAvailable(
    trips.map(t => t.savedDistance)
  );

  const recordedBraking = sumAvailable(
    trips.map(t => t.savedBraking)
  );

  const recordedAcceleration = sumAvailable(
    trips.map(t => t.savedAcceleration)
  );
  const displayTime = `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  // Start collecting GPS data for a new trip.
  const activateGPS = async () => {
    // Remove any previous subscription.
    stopGPSTracking(gpsSubscription.current);
    gpsSubscription.current = null;

    // Reset statistics for the new trip.
    const initialStats = createGPSStats();

    gpsStatsRef.current = initialStats;
    setGpsStats(initialStats);

    // Listen for incoming GPS readings.
    gpsSubscription.current = await startGPSTracking(
      (updatedStats) => {
        gpsStatsRef.current = updatedStats;
        setGpsStats(updatedStats);
      }
    );
  };

  // Stop collecting GPS data.
  const deactivateGPS = () => {
    stopGPSTracking(gpsSubscription.current);
    gpsSubscription.current = null;
  };

  // Initialize motion sensors for a new trip.
  const activateMotion = async () => {
    stopMotionTracking(motionSubscription.current);
    motionSubscription.current = null;

    // Reset motion statistics.
    const initialStats = createMotionStats();

    motionStatsRef.current = initialStats;
    setMotionStats(initialStats);
    setMotionEnabled(false);

    try {
      const permissionGranted =
        await requestMotionPermission();

      // Allow GPS tracking even if motion sensors are unavailable.
      if (!permissionGranted) {
        console.log("Motion sensors unavailable or permission denied.");
        return;
      }

      // Start listening for motion sensor readings.
      motionSubscription.current = startMotionTracking(
        (updatedStats) => {
          motionStatsRef.current = updatedStats;
          setMotionStats(updatedStats);
        }
      );

      setMotionEnabled(true);

    } catch (error) {
      console.warn("Unable to activate motion sensors:", error);
    }
  };

  // Stop motion sensor tracking.
  const deactivateMotion = () => {
    stopMotionTracking(motionSubscription.current);
    motionSubscription.current = null;
    setMotionEnabled(false);
  };

  // Release GPS and motion sensors when the component unmounts.
  useEffect(() => {
    return () => {
      stopGPSTracking(gpsSubscription.current);
      gpsSubscription.current = null;

      stopMotionTracking(motionSubscription.current);
      motionSubscription.current = null;
    };
  }, []);

  const beginTrip = async () => {
    const user = auth.currentUser;

    // Make sure the driver is authenticated.
    if (!user) {
      setNotice("Please log in before starting a trip.");
      return;
    }

    // Prevent duplicate Start Trip requests.
    if (tripRequestPending.current || started) {
      return;
    }

    tripRequestPending.current = true;
    setNotice("");

    try {
      // Request GPS permission before creating a trip.
      const permissionGranted =
        await requestLocationPermission();

      if (!permissionGranted) {
        setNotice("Location permission is required to record trips.");
        return;
      }

      // Initialize GPS before creating the database record.
      await activateGPS();
      await activateMotion();

      // Obtain the Firebase authentication token.
      const token = await user.getIdToken();

      const response = await fetch(
        `${TRIPS_API_URL}/start`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        deactivateGPS();
        deactivateMotion();

        if (response.status === 409) {
          setNotice(
            "An unfinished trip already exists. Please end it before starting another."
          );
          setPage("active");
          return;
        }

        setNotice(data.message || "Unable to start trip.");
        return;
      }

      console.log("Trip created in PostgreSQL:", data.trip);

      // Start the trip timer and open the active trip screen.
      setSeconds(0);
      setStarted(true);
      setPage("active");

    } catch (error) {
      deactivateGPS();
      deactivateMotion();
      console.error("Start Trip error:", error);
      setNotice("Unable to start GPS tracking or connect to the backend.");

    } finally {
      tripRequestPending.current = false;
    }
  };


  const endTrip = async () => {
    const user = auth.currentUser;

    if (!user) {
      setNotice("Please log in to end your trip.");
      return;
    }

    // Prevent multiple simultaneous requests.
    if (tripRequestPending.current) {
      return;
    }

    tripRequestPending.current = true;

    try {
      const token = await user.getIdToken();

      // Retrieve the latest sensor statistics.
      const finalMotionStats = motionStatsRef.current;
      const finalStats = gpsStatsRef.current;

      // Calculate driving statistics before saving.
      const drivingStats = calculateDrivingScore(
        finalStats.route,
        finalStats.distanceKm,
        finalMotionStats.suddenMovements
      );

      // Prepare statistics for the backend.
      const statistics = {
        distance_km:
          finalStats.route.length >= 2
            ? Number(finalStats.distanceKm.toFixed(2))
            : null,

        max_speed_kmh:
          finalStats.route.length > 0 &&
            Number.isFinite(finalStats.maxSpeedKmh) &&
            finalStats.maxSpeedKmh >= 0 &&
            finalStats.maxSpeedKmh <= 200
            ? finalStats.maxSpeedKmh
            : null,

        driving_score: drivingStats.score,

        harsh_braking_count:
          drivingStats.validSamples > 0
            ? drivingStats.harshBraking
            : null,

        rapid_acceleration_count:
          drivingStats.validSamples > 0
            ? drivingStats.rapidAcceleration
            : null,

        sudden_movement_count:
          drivingStats.suddenMovements > 0
            ? drivingStats.suddenMovements
            : null,

        valid_gps_samples: drivingStats.validSamples,
      };

      console.log("Driving statistics:", statistics);

      // Complete the trip and save statistics.
      const response = await fetch(
        `${TRIPS_API_URL}/end`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...statistics,
            route: finalStats.route,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setNotice(
          data.message || "Unable to end trip."
        );
        return;
      }

      // Stop tracking after successful completion.
      deactivateGPS();
      deactivateMotion();
      setStarted(false);

      // Retrieve the saved trip from the backend.
      const savedTrip = data.trip;
      // Confirm how many GPS coordinates were saved.
      console.log(
        "GPS coordinates saved:",
        data.saved_route_points
      );

      const date = new Date(savedTrip.started_at);
      const endDate = new Date(savedTrip.ended_at);

      // Update the existing trip history.
      const trip: Trip = {
        id: Number(savedTrip.id),

        startedAt: date.toISOString(),
        endedAt: endDate.toISOString(),

        date: date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),

        start: date.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),

        end: endDate.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),

        minutes: Math.floor(
          (endDate.getTime() - date.getTime()) / 60000
        ),

        distance: savedTrip.distance_km ?? 0,
        savedDistance: savedTrip.distance_km ?? null,
        savedBraking: savedTrip.harsh_braking_count ?? null,
        savedAcceleration: savedTrip.rapid_acceleration_count ?? null,
        score: savedTrip.driving_score ?? null,

        speeding: 0,
        braking: savedTrip.harsh_braking_count ?? 0,
        acceleration:
          savedTrip.rapid_acceleration_count ?? 0,
      };

      setTrips(previous => [
        trip,
        ...previous.filter(
          existingTrip => existingTrip.id !== trip.id
        ),
      ]);

      setChosen(trip);

      // Display statistics returned by Supabase
      // through the Express backend.
      setCompletedTrip({
        id: Number(savedTrip.id),
        started_at: savedTrip.started_at,
        ended_at: savedTrip.ended_at,
        driving_score: savedTrip.driving_score,
        distance_km: savedTrip.distance_km,
        max_speed_kmh: savedTrip.max_speed_kmh,
        harsh_braking_count:
          savedTrip.harsh_braking_count,
        rapid_acceleration_count:
          savedTrip.rapid_acceleration_count,
        sudden_movement_count:
          savedTrip.sudden_movement_count,
        valid_gps_samples:
          savedTrip.valid_gps_samples,
      });

      setPage("summary");

      setNotice(
        "Trip completed and driving statistics saved successfully."
      );

      console.log(
        "Trip statistics saved in PostgreSQL:",
        savedTrip
      );

    } catch (error) {
      console.error("End Trip error:", error);

      setNotice(
        "Unable to complete the trip. Please try again."
      );

    } finally {
      tripRequestPending.current = false;
    }
  };

// Retrieve the saved GPS route when Trip Details opens.
useEffect(() => {
  if (page !== 'details') {
    return;
  }

  let cancelled = false;

  const loadRoute = async () => {
    setRouteLoading(true);
    setRouteError('');
    setTripRoute([]);

    try {
      const user = auth.currentUser;

      if (!user) {
        throw new Error("User is not authenticated");
      }

      // Retrieve the Firebase authentication token.
      const token = await user.getIdToken();

      // Retrieve the selected trip's GPS coordinates.
      const route = await getTripRoute(chosen.id, token);

      if (!cancelled) {
        setTripRoute(route);

        console.log(
          `Trip ${chosen.id}: Retrieved ${route.length} GPS coordinates`
        );
      }

    } catch (error) {
      if (!cancelled) {
        setRouteError(
          error instanceof Error
            ? error.message
            : "Failed to retrieve GPS route"
        );

        console.error("GPS route retrieval error:", error);
      }

    } finally {
      if (!cancelled) {
        setRouteLoading(false);
      }
    }
  };

  loadRoute();

  // Prevent outdated requests from updating the screen.
  return () => {
    cancelled = true;
  };
}, [page, chosen.id, isAuthenticated]);

  const openTrip = (trip: Trip) => { setChosen(trip); setPage('details'); };

  const signIn = async () => {
    console.log("DRIVEWISE LOGIN BUTTON PRESSED");
    if (!email.trim() || !password) {
      setNotice('Please enter your email and password.');
      return;
    }

    if (parent) {
      setNotice('Parent login is not available yet.');
      return;
    }

    try {
      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      setPassword('');
      setNotice('Login successful!');
      setPage('driver');

    } catch (error: any) {
      if (error.code === 'auth/invalid-email') {
        setNotice('Please enter a valid email address.');
      } else if (error.code === 'auth/invalid-credential') {
        setNotice('Incorrect email or password.');
      } else if (error.code === 'auth/too-many-requests') {
        setNotice('Too many attempts. Please try again later.');
      } else {
        setNotice('Login failed. Please try again.');
        console.error(error);
      }
    }
  };


  const register = async () => {
    if (!name.trim()) {
      setNotice('Please enter your full name.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setNotice('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setNotice('Password must contain at least 8 characters.');
      return;
    }

    try {
      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      await updateProfile(result.user, {
        displayName: name.trim()
      });

      setParent(false);
      setPassword('');
      setNotice('Driver account created successfully!');
      setPage('driver');
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        setNotice('This email is already registered.');
      } else if (error.code === 'auth/weak-password') {
        setNotice('Please choose a stronger password.');
      } else if (error.code === 'auth/invalid-email') {
        setNotice('Please enter a valid email address.');
      } else {
        setNotice('Registration failed. Please try again.');
        console.error(error);
      }
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);

      setName('');
      setEmail('');
      setPassword('');
      setParent(false);
      setNotice('Logged out successfully.');
      setPage('login');
    } catch (error) {
      setNotice('Logout failed. Please try again.');
      console.error(error);
    }
  };

  // Header title and subtitle for each application screen.
  const headerData: Record<Page, [string, string]> = {
    summary: ['Trip Summary', 'Review your completed trip'],
    login: ['Login', 'Access your driver or parent account'],
    register: ['Driver Registration', 'Create your driver account'],
    driver: ['Driver Dashboard', 'Your driving overview'],
    active: ['Active Trip', 'Track your current trip'],
    history: ['Trip History', 'Completed trips'],
    details: ['Trip Details', 'Review your driving activity'],
    analytics: ['Driving Analytics', 'Review your driving performance'],
    links: [
      'Account Linking',
      parent ? 'Parent account · Demo access' : 'You control parent access',
    ],
    parent: ['Parent Dashboard', 'View linked driver summaries'],
    rewards: ['Driving Rewards', 'Explore rewards for safe driving'],
    profile: ['Driver Profile', 'Manage your account information'],
    settings: ['Account Settings', 'Manage your account and get help'],
  };
  const isAuth = page === 'login' || page === 'register';
  const [title, subtitle] = headerData[page];
  if (authLoading || themeLoading) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.bodyText}>Checking login...</Text>
      </View>
    );
  }

  if (!isAuthenticated && !isAuth) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <Text style={styles.bodyText}>Please log in to continue.</Text>
        <Button text="Go to Login" onPress={() => setPage('login')} />
      </View>
    );
  }
  return <SafeAreaView style={styles.safe}><StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} /><View style={styles.appShell}>
    <ScrollView
      ref={mainScrollRef}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 26 }}
      keyboardShouldPersistTaps="handled"
    >
      {page !== 'settings' && page !== 'profile' && <View style={styles.header}><Text style={styles.eyebrow}>SMARTPHONE-BASED DRIVER ANALYTICS SYSTEM</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text></View>}
      {notice ? <Pressable onPress={() => setNotice('')} style={styles.notice}><Text style={styles.muted}>{notice}   ×</Text></Pressable> : null}
      {page === 'login' && <Section><Heading>Welcome back.</Heading><Text style={styles.description}>Log in to view your trips or the driving summaries shared with you.</Text><Field title="Email" value={email} onChange={setEmail} placeholder="you@example.com" /><Field title="Password" value={password} onChange={setPassword} placeholder="Enter your password" secure />
        <View style={{ marginBottom: 16 }}><Text style={styles.label}>Demo account type</Text><View style={styles.choiceRow}><Pressable onPress={() => setParent(false)} style={[styles.choice, !parent && styles.choiceActive]}><Text style={styles.bodyText}>Driver</Text></Pressable><Pressable onPress={() => setParent(true)} style={[styles.choice, parent && styles.choiceActive]}><Text style={styles.bodyText}>Parent</Text></Pressable></View></View>
        <Button text="Login" onPress={signIn} /><Pressable onPress={() => { setNotice(''); setPage('register'); }}><Text style={styles.centered}>New driver?  <Text style={styles.underlined}>Create an account</Text></Text></Pressable><View style={styles.note}><Text style={styles.noteTitle}>For parents</Text><Text style={styles.muted}>A driver’s approval will be required to access driving information in the planned full system.</Text></View></Section>}
      {page === 'register' && (
        <Section>
          <Heading>Understand your driving.</Heading>

          <Text style={styles.description}>
            Record trips with your smartphone and review your driving habits.
          </Text>

          <Field
            title="Name"
            value={name}
            onChange={setName}
            placeholder="Full name"
          />

          <Field
            title="Email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
          />

          <Field
            title="Password"
            value={password}
            onChange={setPassword}
            placeholder="Create a password"
            secure
          />

          <Text style={[styles.muted, {
            marginTop: -10,
            marginBottom: 20
          }]}>
            Use at least 8 characters.
          </Text>

          <Button text="Sign Up" onPress={register} />

          <Pressable onPress={() => {
            setNotice('');
            setPage('login');
          }}>
            <Text style={styles.centered}>
              Already have an account?{' '}
              <Text style={styles.underlined}>Login</Text>
            </Text>
          </Pressable>

          <View style={styles.note}>
            <Text style={styles.noteTitle}>
              Your driving information stays yours.
            </Text>
            <Text style={styles.muted}>
              Parents can view authorized information only after
              you approve an account link in the planned system.
            </Text>
          </View>
        </Section>
      )}

      {page === 'driver' && <Section>

        <Heading>Your driving scores</Heading>

        {/* Swipeable driving score dashboard */}
        <View
          onLayout={(event) => {
            setScoreCardWidth(event.nativeEvent.layout.width);
          }}
        >
          <ScrollView
            horizontal
            pagingEnabled
            onMomentumScrollEnd={event => setScorePage(Math.max(0, Math.min(2, Math.round(event.nativeEvent.contentOffset.x / Math.max(1, scoreCardWidth)))))}
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 12 }}
          >
            {[
              {
                title: 'Recent Trip',
                value: recentScore,
                period: 'Latest completed trip'
              },
              {
                title: 'Weekly Average',
                value: weeklyScore,
                period: 'Current week'
              },
              {
                title: 'Monthly Average',
                value: monthlyScore,
                period: 'Current month'
              },
            ].map((item, index) => (
              <View
                key={index}
                style={{
                  width: scoreCardWidth,
                  paddingVertical: 12,
                  alignItems: 'center',
                }}
              >
                <ScoreRing value={item.value} />
                <Heading>{item.title}</Heading>
                <Text style={styles.muted}>
                  {item.period}
                </Text>
              </View>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 }}>
            {[0, 1, 2].map(i => <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === scorePage ? colors.accent : colors.border }} />)}
          </View>
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 8 }]}>Swipe to view more scores</Text>
        </View>

        {/* Start actual GPS and motion tracking */}
        <View style={{ height: 20 }} />

        <Button text="Start Trip" onPress={beginTrip} />

        <Text style={[styles.muted, { marginTop: 10 }]}>
          Start a trip to record GPS data and analyse
          your driving behaviour.
        </Text>

        {/* Recent trip history */}
        <View style={[
          styles.spaceBetween,
          { marginTop: 27, marginBottom: 13 }
        ]}>
          <Heading>Recent trips</Heading>

          <Text
            style={styles.underlined}
            onPress={() => setPage('history')}
          >
            View all
          </Text>
        </View>

        {trips.slice(0, 3).map(t => (
          <TripRow
            key={t.id}
            trip={t}
            open={() => openTrip(t)}
          />
        ))}

        <Text style={[styles.muted, { marginTop: 22 }]}>
          Manage who can view your driving information in Links.
        </Text>


        <View style={{ marginTop: 16 }}>
          <Button
            text="View Driving Rewards"
            onPress={() => setPage('rewards')}
          />
        </View>

        <View style={{ marginTop: 20 }}>
          <View style={{ marginBottom: 12 }}>
            <Button text="My Profile" onPress={() => setPage('profile')} />
          </View>
          <Button text="Logout" outline onPress={logout} />
        </View>
      </Section>}

      {page === 'profile' && (
        <DriverProfile
          onBack={() => setPage('driver')}
          onOpenSettings={() => {
            setNotice('');
            setPage('settings');
          }}
        />
      )}

      {page === 'settings' && (
        <AccountSettings
          onBack={() => setPage('profile')}
          onEditProfile={() => setPage('profile')}
          onLogout={logout}
          onScrollToSection={() => {
            mainScrollRef.current?.scrollToEnd({
              animated: true,
            });
          }}
          onScrollToTop={() => {
            mainScrollRef.current?.scrollTo({
              y: 0,
              animated: true,
            });
          }}
        />
      )}

      {page === 'active' && (
        <Section>

          <View style={styles.note}>
            <Text style={styles.noteTitle}>
              {started
                ? "● Recording trip"
                : "Unfinished trip"}
            </Text>
          </View>

          {/* Trip duration */}
          <View style={styles.timerBlock}>
            <Text style={styles.muted}>Trip duration</Text>

            <Text style={styles.timer}>{displayTime}</Text>

            <Text style={styles.muted}>
              Hours : Minutes : Seconds
            </Text>
          </View>
{/* Live driving route */}
<Box>
  <Heading>Live driving route</Heading>

  <TripRouteMap
    live={started}
    route={gpsStats.route.map(point => ({
      latitude: point.latitude,
      longitude: point.longitude,
      speed_kmh: point.speedKmh,
      accuracy_m: point.accuracy,
      recorded_at: new Date(point.timestamp).toISOString(),
    }))}
  />
</Box>
          {/* Live GPS information */}
          <Box>
            <Heading>Live trip information</Heading>

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Distance traveled</Text>
              <Text style={styles.bodyText}>{gpsStats.distanceKm.toFixed(2)} km</Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Current speed</Text>
              <Text style={styles.bodyText}>
                {gpsStats.currentSpeedKmh === null
                  ? "Unavailable"
                  : `${gpsStats.currentSpeedKmh.toFixed(1)} km/h`}
              </Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Maximum speed</Text>
              <Text style={styles.bodyText}>{gpsStats.maxSpeedKmh.toFixed(1)} km/h</Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>GPS status</Text>
              <Text style={styles.bodyText}>
                {!started
                  ? "Inactive"
                  : gpsStats.route.length > 0
                    ? "Connected"
                    : "Waiting for GPS..."}
              </Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Motion sensors</Text>
              <Text style={styles.bodyText}>
                {motionEnabled
                  ? motionStats.samples > 0
                    ? "Connected"
                    : "Waiting for readings..."
                  : "Unavailable"}
              </Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Acceleration</Text>
              <Text style={styles.bodyText}>
                {motionStats.currentAcceleration.toFixed(2)} m/s²
              </Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Peak acceleration</Text>
              <Text style={styles.bodyText}>
                {motionStats.maxAcceleration.toFixed(2)} m/s²
              </Text>
            </View>

            <View style={styles.rule} />

            <View style={styles.spaceBetween}>
              <Text style={styles.muted}>Sudden movements</Text>
              <Text style={styles.bodyText}>{motionStats.suddenMovements}</Text>
            </View>
          </Box>

          <Text style={[styles.centered, styles.muted]}>
            Keep your phone secured while driving.
            End your trip only when safely parked.
          </Text>

          <Button text="End Trip" onPress={endTrip} />

          <Text style={[styles.centered, styles.muted]}>
            Your completed trip will appear in Trip History.
          </Text>

        </Section>
      )}
      {page === 'history' && (
        <Section>

          {/* Toggle between recent trips and all trips */}
          <Pressable
            style={styles.selectRow}
            onPress={() =>
              setRange(r =>
                r === 'Last 7 days'
                  ? 'All trips'
                  : 'Last 7 days'
              )
            }
          >
            <Text style={styles.bodyText}>{range}</Text>
            <Text style={styles.bodyText}>⌄</Text>
          </Pressable>

          {/* Summary of filtered trips */}
          <View style={styles.summary}>
            <View>
              <Text style={styles.summaryNumber}>
                {filteredTrips.length}
              </Text>
              <Text style={styles.muted}>
                Completed trips
              </Text>
            </View>

            <View>
              <Text style={styles.summaryNumber}>
                {filteredDistance.toFixed(1)} km
              </Text>
              <Text style={styles.muted}>
                Total distance
              </Text>
            </View>
          </View>

          <View style={[
            styles.spaceBetween,
            { marginBottom: 12 }
          ]}>
            <Heading>{range}</Heading>
            <Text style={styles.muted}>Score</Text>
          </View>

          {/* Display an empty state or the filtered trips */}
          {filteredTrips.length === 0 ? (
            <Text style={[
              styles.muted,
              { marginTop: 20, textAlign: 'center' }
            ]}>
              {range === 'Last 7 days'
                ? 'No completed trips in the last 7 days.'
                : 'No trip history available. Your completed trips will appear here.'}
            </Text>
          ) : (
            filteredTrips.map(t => (
              <TripRow
                key={t.id}
                trip={t}
                open={() => openTrip(t)}
              />
            ))
          )}

          {filteredTrips.length > 0 && (
            <Text style={[styles.muted, { marginTop: 20 }]}>
              Select a trip to review its driving events.
            </Text>
          )}

        </Section>
      )}
      {page === 'summary' && completedTrip && (
        <EndTripSummary
          trip={completedTrip}
          onDashboard={() => {
            setCompletedTrip(null);
            setNotice('');
            setPage('driver');
          }}
        />
      )}
      {page === 'details' && <Section>
  <BackButton text="Back to Trip History" onPress={() => setPage('history')} />

  <Heading>{chosen.date}</Heading>

  <View style={[styles.spaceBetween, { marginVertical: 16 }]}>
    <View>
      <Text style={styles.muted}>Start time</Text>
      <Text style={styles.label}>{chosen.start}</Text>
    </View>

    <View>
      <Text style={styles.muted}>End time</Text>
      <Text style={styles.label}>{chosen.end}</Text>
    </View>
  </View>

  <View style={[styles.summary, styles.spaceBetween]}>
    <Text style={styles.bodyText}>
      <Text style={styles.noteTitle}>
        {chosen.minutes} min
      </Text> duration
    </Text>

    <Text style={styles.bodyText}>
      <Text style={styles.noteTitle}>
        {chosen.distance.toFixed(1)} km
      </Text> distance
    </Text>
  </View>

  <Heading>Recorded route</Heading>

  {/* Display the recorded GPS route. */}
  {routeLoading ? (
    <View style={styles.mapPlaceholder}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.muted}>
        Loading recorded route...
      </Text>
    </View>
  ) : routeError ? (
    <View style={styles.mapPlaceholder}>
      <Text style={styles.muted}>
        {routeError}
      </Text>
    </View>
  ) : (
    <TripRouteMap key={chosen.id} route={tripRoute} />
  )}

  <Box>
    <Heading>Trip driving score</Heading>
    <Text style={[styles.bigScore, { color: scoreColor(chosen.score, colors) }]}>
        {chosen.score ?? "N/A"}
        <Text style={styles.scoreSuffix}>
          {chosen.score !== null ? " / 100" : ""}
        </Text>
      </Text><View style={styles.track}><View style={[styles.fill, { backgroundColor: scoreColor(chosen.score, colors), width: `${chosen.score ?? 0}%` as `${number}%` }]} /></View></Box><View style={[styles.spaceBetween, { marginTop: 24 }]}><Heading>Driving events</Heading><Text style={styles.muted}>{chosen.speeding + chosen.braking + chosen.acceleration} total</Text></View><EventRow label="Speeding" count={chosen.speeding} /><EventRow label="Harsh braking" count={chosen.braking} /><EventRow label="Sudden acceleration" count={chosen.acceleration} /></Section>}

      {page === 'analytics' && (
        <Section>
          {historyLoading ? (
            <ActivityIndicator size="large" color={colors.accent} />
          ) : historyError ? (
            <Text style={styles.muted}>
              {historyError}
            </Text>
          ) : trips.length === 0 ? (
            <Box>
              <Heading>No completed trips</Heading>
              <Text style={styles.muted}>
                Complete a trip to view your driving analytics.
              </Text>
            </Box>
          ) : (
            <>
              <Box>
                <Heading>Average driving score</Heading>

                <Text style={[styles.bigScore, { color: scoreColor(score, colors) }]}>
                  {score ?? 'N/A'}
                  <Text style={styles.scoreSuffix}>
                    {score !== null ? ' / 100' : ''}
                  </Text>
                </Text>

                {score !== null && (
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { backgroundColor: scoreColor(score, colors), width: `${score}%` as `${number}%` }
                      ]}
                    />
                  </View>
                )}

                <Text style={styles.muted}>
                  {trips.length} completed trips
                </Text>

                <Text style={styles.muted}>
                  {scoredTrips.length} trips with valid scores
                </Text>

                {score === null && (
                  <Text style={styles.muted}>
                    Insufficient driving data to calculate
                    an average score.
                  </Text>
                )}
              </Box>

              <Box>
                <Heading>Recorded distance</Heading>

                <Text style={styles.bigScore}>
                  {recordedDistance !== null
                    ? `${recordedDistance.toFixed(1)} km`
                    : 'Unavailable'}
                </Text>

                <Text style={styles.muted}>
                  Total available distance from saved trips.
                  Missing measurements are excluded.
                </Text>
              </Box>

              <Heading>Driving events</Heading>

              <EventRow
                label="Harsh braking"
                sub="Recorded braking events"
                count={recordedBraking}
              />

              <EventRow
                label="Rapid acceleration"
                sub="Recorded acceleration events"
                count={recordedAcceleration}
              />

              <Box>
                <Text style={styles.muted}>
                  Speeding and sharp-turn detection are
                  currently unavailable.
                </Text>

                <Text style={styles.muted}>
                  Event totals include recorded measurements
                  only. Missing sensor data does not indicate
                  safe driving.
                </Text>
              </Box>

              <View style={styles.note}>
                <Text style={styles.noteTitle}>
                  How your score is calculated
                </Text>

                <Text style={styles.muted}>
                  Driving scores are calculated using GPS
                  speed changes, detected driving events
                  and trip distance. Trips with insufficient
                  GPS data are excluded from the average.
                </Text>
              </View>
            </>
          )}
        </Section>
      )}
      {/* Driving rewards and store discounts */}
      {page === 'rewards' && (
        <Section>
          <BackButton text="Back to Dashboard" onPress={() => setPage('driver')} />

          {/* Store rewards */}
<DrivingRewards drivingScore={monthlyScore} />

{/* Insurance benefits based on monthly driving performance */}
<InsuranceBenefits drivingScore={monthlyScore} />

        </Section>
      )}
      {page === 'links' && <Section><Box><Heading>Send linking request</Heading><Field title="Parent email" value={parentEmail} onChange={setParentEmail} placeholder="parent@example.com" /><Button text="Send Request" onPress={() => setNotice(parentEmail.includes('@') ? 'Demo request recorded locally; no email was sent.' : 'Enter a valid parent email.')} /><Text style={[styles.muted, { marginTop: 10 }]}>Approved connections will share only permitted driving summaries.</Text></Box><View style={{ height: 16 }} /><Box><View style={styles.spaceBetween}><Heading>Pending request ({pending ? 1 : 0})</Heading><Text style={styles.muted}>NO ACCESS</Text></View>{pending ? <><Text style={styles.label}>Morgan Lee · Parent</Text><Text style={styles.muted}>Wants to link · Awaiting approval</Text><Text style={[styles.muted, { marginVertical: 12 }]}>Approve to share score, trip summaries and event counts. Reject to share nothing.</Text><View style={styles.choiceRow}><View style={{ flex: 1 }}><Button text="Approve" onPress={() => { setPending(false); setApproved(true); setNotice('Demo connection approved locally.'); }} /></View><View style={{ flex: 1 }}><Button text="Reject" outline onPress={() => { setPending(false); setNotice('Demo request rejected.'); }} /></View></View></> : <Text style={styles.muted}>No pending requests.</Text>}</Box><View style={{ height: 16 }} /><Box><Heading>Approved connection ({approved ? 1 : 0})</Heading>{approved ? <><Text style={styles.label}>Taylor Rivera · Parent</Text><Text style={[styles.muted, { marginVertical: 10 }]}>Shared: score, trip summaries and event counts. Not shared: live location or raw sensor data.</Text><Button text="Remove Connection" outline onPress={() => { setApproved(false); setNotice('Demo connection removed locally.'); }} /><Text style={[styles.muted, { marginTop: 10 }]}>Removing ends this simulated parent connection.</Text></> : <Text style={styles.muted}>No approved connections.</Text>}</Box></Section>}
      {page === 'parent' && <Section><View style={styles.spaceBetween}><Heading>Linked drivers (2)</Heading><Text style={styles.underlined} onPress={() => setPage('links')}>Manage links</Text></View><Text style={[styles.muted, { marginVertical: 14 }]}>Authorized summaries · Last 7 days · Demo data</Text><Box><View style={styles.spaceBetween}><Heading>Alex Rivera</Heading><Text style={styles.bodyText}>Driver approved</Text></View><View style={styles.spaceBetween}><Text style={styles.bigScore}>{score ?? "N/A"}<Text style={styles.scoreSuffix}>{score !== null ? " / 100" : ""}</Text></Text><Text style={styles.muted}>{trips.length} completed trips{'\n'}{totalKm.toFixed(1)} km</Text></View><Text style={styles.bodyText}>Latest: Nov 2 · 28 min · 18.4 km</Text><Text style={[styles.muted, { marginTop: 8 }]}>Speeding {events.speeding} · Braking {events.braking} · Acceleration {events.acceleration}</Text><View style={styles.rule} /><Text style={styles.muted}>Shared by Alex: score, trip summaries and event counts.</Text></Box><View style={{ height: 16 }} /><Box><Heading>Sam Rivera</Heading><View style={styles.spaceBetween}><Text style={styles.bigScore}>91<Text style={styles.scoreSuffix}> / 100</Text></Text><Text style={styles.muted}>4 completed trips{'\n'}62.3 km</Text></View><View style={styles.rule} /><Text style={styles.muted}>Shared by Sam: score and weekly totals only. Trip details and events are not authorized.</Text></Box><View style={styles.note}><Text style={styles.noteTitle}>Driver-controlled access</Text><Text style={styles.muted}>Only approved information is shown. Live location and raw sensor data are not shared.</Text></View><View style={{ marginTop: 15 }}>
        <Button text="Switch account" outline onPress={logout} />
      </View>
      </Section>}
    </ScrollView>
    {!isAuth && <TabBar page={page} navigate={p => { setNotice(''); setPage(p); }} parent={parent} />}
  </View></SafeAreaView>;
}
function TripRow({ trip, open }: { trip: Trip; open: () => void }) { const { colors } = useTheme(); const styles = useAppStyles(); return <Pressable onPress={open} style={styles.tripRow}><View style={{ flex: 1 }}><Text style={styles.tripName}>{trip.date} · {trip.start}</Text><Text style={styles.muted}>{trip.minutes} min · {trip.distance.toFixed(1)} km</Text></View><Text style={[styles.tripScore, { color: scoreColor(trip.score, colors) }]}>{trip.score ?? "N/A"}<Text style={styles.scoreSuffix}>{trip.score !== null ? " /100" : ""}</Text></Text><Text style={styles.chevron}>›</Text></Pressable>; }
function EventRow({
  label,
  count,
  sub,
}: {
  label: string;
  count: number | null;
  sub?: string;
}) { const styles = useAppStyles();
  return (
    <View style={styles.eventRow}>
      <View>
        <Text style={styles.tripName}>
          {label}
        </Text>

        {sub && (
          <Text style={styles.muted}>
            {sub}
          </Text>
        )}
      </View>

      <Text style={styles.eventCount}>
        {count ?? 'Unavailable'}
      </Text>
    </View>
  );
}


function useAppStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => createStyles(colors), [colors]);
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  bodyText: { color: colors.text },
  placeholder: { color: colors.placeholder },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  backButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.backButtonBackground, marginBottom: 24 },
  safe: { flex: 1, backgroundColor: colors.background }, appShell: { flex: 1, width: '100%', maxWidth: 470, alignSelf: 'center', backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }, header: { paddingHorizontal: 24, paddingTop: 29, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: colors.border }, eyebrow: { fontSize: 11, letterSpacing: 1.1, color: colors.secondaryText, marginBottom: 10 }, title: { fontSize: 28, fontWeight: '700', color: colors.text }, subtitle: { fontSize: 14, color: colors.secondaryText, marginTop: 5 }, section: { paddingHorizontal: 24, paddingTop: 24 }, sectionTitle: { fontSize: 19, fontWeight: '700', color: colors.text, marginBottom: 12 }, description: { fontSize: 16, lineHeight: 25, color: colors.secondaryText, marginBottom: 28 }, card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 4, padding: 18 }, label: { fontSize: 15, fontWeight: '500', color: colors.text, marginBottom: 9 }, input: { borderWidth: 1, borderColor: colors.border, borderRadius: 4, paddingHorizontal: 14, height: 49, fontSize: 15, color: colors.text }, button: { backgroundColor: colors.primary, borderRadius: 4, alignItems: 'center', justifyContent: 'center', minHeight: 50, padding: 8 }, buttonText: { color: colors.primaryText, fontWeight: '700', fontSize: 16 }, outlineButton: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.background }, outlineButtonText: { color: colors.text }, centered: { textAlign: 'center', fontSize: 14, marginTop: 20, marginBottom: 12, color: colors.secondaryText, lineHeight: 23 }, underlined: { textDecorationLine: 'underline', color: colors.text, fontSize: 14 }, muted: { fontSize: 14, lineHeight: 22, color: colors.secondaryText }, note: { backgroundColor: colors.surface, padding: 17, marginTop: 24 }, noteTitle: { fontWeight: '700', fontSize: 16, color: colors.text, marginBottom: 6 }, spaceBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, bigScore: { fontSize: 42, fontWeight: '700', color: colors.text, marginVertical: 14 }, scoreSuffix: { fontSize: 16, color: colors.secondaryText, fontWeight: '400' }, tripRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 17, borderBottomWidth: 1, borderColor: colors.border, gap: 9 }, tripName: { fontSize: 15, color: colors.text, marginBottom: 5 }, tripScore: { fontSize: 23, fontWeight: '700', color: colors.text }, chevron: { fontSize: 25, color: colors.secondaryText }, tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 8, paddingVertical: 7, backgroundColor: colors.background }, tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 5 }, activeTab: { backgroundColor: colors.backButtonBackground }, tabSymbol: { fontSize: 27, color: colors.text }, tabLabel: { fontSize: 12, color: colors.text }, timerBlock: { alignItems: 'center', paddingVertical: 48 }, timer: { fontSize: 49, fontWeight: '500', color: colors.text, marginVertical: 12 }, rule: { borderBottomWidth: 1, borderColor: colors.border, marginVertical: 15 }, summary: { backgroundColor: colors.surface, padding: 20, flexDirection: 'row', justifyContent: 'space-between', marginVertical: 22 }, summaryNumber: { fontSize: 26, fontWeight: '700', color: colors.text }, selectRow: { borderWidth: 1, borderColor: colors.border, padding: 15, flexDirection: 'row', justifyContent: 'space-between' }, back: { fontSize: 15, color: colors.backButtonText, fontWeight: '600' }, mapPlaceholder: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, height: 170, alignItems: 'center', justifyContent: 'center', marginVertical: 14 }, track: { height: 10, backgroundColor: colors.border, marginVertical: 16 }, fill: { height: '100%', backgroundColor: colors.accent }, eventRow: { paddingVertical: 21, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, eventCount: { fontSize: 26, fontWeight: '700', color: colors.text }, notice: { backgroundColor: colors.warningBackground, padding: 12, marginHorizontal: 24, marginTop: 12 }, choiceRow: { flexDirection: 'row', gap: 10 }, choice: { flex: 1, padding: 13, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }, choiceActive: { backgroundColor: colors.backButtonBackground, borderColor: colors.text }
});
