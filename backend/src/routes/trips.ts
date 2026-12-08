
import { Router } from "express";
import { pool } from "../db";
import { verifyFirebaseToken } from "../middleware/auth";
import type { AuthenticatedRequest } from "../middleware/auth";

const router = Router();

// Validate optional numeric driving statistics.
function validNumber(
  value: unknown,
  min: number,
  max: number,
  integer = false
): boolean {
  return (
    value === null ||
    value === undefined ||
    (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      (!integer || Number.isInteger(value))
    )
  );
}

// Maximum number of GPS coordinates accepted per trip.
const MAX_ROUTE_POINTS = 20000;

// Represents a GPS coordinate received from the frontend.
type RoutePoint = {
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  accuracy: number;
  timestamp: number;
};

// Validate an individual GPS coordinate.
function validRoutePoint(value: unknown): value is RoutePoint {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const point = value as Record<string, unknown>;

  return (
    typeof point.latitude === "number" &&
    validNumber(point.latitude, -90, 90) &&

    typeof point.longitude === "number" &&
    validNumber(point.longitude, -180, 180) &&

    (point.speedKmh === null ||
      (typeof point.speedKmh === "number" &&
        validNumber(point.speedKmh, 0, 200))) &&

    typeof point.accuracy === "number" &&
    validNumber(point.accuracy, 0, 25) &&

    // GPS timestamps may contain fractional milliseconds.
    typeof point.timestamp === "number" &&
    validNumber(point.timestamp, 1, Date.now() + 60000)
    );
    }

// Validate the entire GPS route.
function validRoute(value: unknown): value is RoutePoint[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_ROUTE_POINTS &&
    value.every(validRoutePoint)
  );
}

// Start a new trip.
router.post("/start", verifyFirebaseToken, async (req, res) => {
  const firebaseUid = (req as AuthenticatedRequest).firebaseUid;

  if (!firebaseUid) {
    res.status(401).json({
      message: "User is not authenticated"
    });
    return;
  }

  try {
    const userResult = await pool.query(
      `INSERT INTO public.users (firebase_uid)
       VALUES ($1)
       ON CONFLICT (firebase_uid)
       DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid
       RETURNING id`,
      [firebaseUid]
    );

    const driverId = userResult.rows[0].id;

    const tripResult = await pool.query(
      `INSERT INTO public.trips (driver_id, status)
       VALUES ($1, 'active')
       RETURNING id, driver_id, status, started_at`,
      [driverId]
    );

    const trip = tripResult.rows[0];

    res.status(201).json({
      message: "Trip started successfully",
      trip
    });

  } catch (error: unknown) {
    const dbError = error as {
      code?: string;
      constraint?: string;
    };

    if (
      dbError.code === "23505" &&
      dbError.constraint === "one_active_trip_per_driver"
    ) {
      res.status(409).json({
        message: "You already have an active trip"
      });
      return;
    }

    console.error("Start Trip error:", error);

    res.status(500).json({
      message: "Failed to start trip"
    });
  }
});

// End a trip and save driving statistics.
router.post("/end", verifyFirebaseToken, async (req, res) => {
  const firebaseUid = (req as AuthenticatedRequest).firebaseUid;

  if (!firebaseUid) {
    res.status(401).json({
      message: "User is not authenticated"
    });
    return;
  }

  // Retrieve driving statistics and GPS coordinates
// sent by the frontend.
const {
  distance_km = null,
  max_speed_kmh = null,
  driving_score = null,
  harsh_braking_count = null,
  rapid_acceleration_count = null,
  sudden_movement_count = null,
  valid_gps_samples = null,
  route = []
} = req.body ?? {};

// Reject invalid GPS coordinates before saving the trip.
if (!validRoute(route)) {
  res.status(400).json({
    message: "Invalid GPS route data"
  });
  return;
}

  // Reject invalid statistics before updating the database.
  if (
    !validNumber(distance_km, 0, Number.MAX_VALUE) ||
    !validNumber(max_speed_kmh, 0, 200) ||
    !validNumber(driving_score, 0, 100, true) ||
    !validNumber(harsh_braking_count, 0, 2147483647, true) ||
    !validNumber(rapid_acceleration_count, 0, 2147483647, true) ||
    !validNumber(sudden_movement_count, 0, 2147483647, true) ||
    !validNumber(valid_gps_samples, 0, 2147483647, true)
  ) {
    res.status(400).json({
      message: "Invalid driving statistics"
    });
    return;
  }

  // A score requires sufficient GPS data.
  if (
    driving_score !== null &&
    (
      valid_gps_samples === null ||
      valid_gps_samples < 10 ||
      distance_km === null ||
      distance_km < 0.5
    )
  ) {
    res.status(400).json({
      message: "Insufficient GPS data for driving score"
    });
    return;
  }

    // Obtain a dedicated database connection for the transaction.
    const client = await pool.connect().catch(error => {
      console.error("Database connection error:", error);
      return null;
    });

    if (!client) {
      res.status(500).json({
        message: "Database connection failed"
      });
      return;
    }

    try {
      // Start the database transaction.
      await client.query("BEGIN");

      // Complete the trip and save driving statistics.
      const result = await client.query(
        `UPDATE public.trips
         SET status = 'completed',
             ended_at = NOW(),
             distance_km = $2,
             max_speed_kmh = $3,
             driving_score = $4,
             harsh_braking_count = $5,
             rapid_acceleration_count = $6,
             sudden_movement_count = $7,
             valid_gps_samples = $8
         WHERE driver_id = (
           SELECT id
           FROM public.users
           WHERE firebase_uid = $1
         )
         AND status = 'active'
         RETURNING
           id,
           driver_id,
           status,
           started_at,
           ended_at,
           distance_km,
           max_speed_kmh,
           driving_score,
           harsh_braking_count,
           rapid_acceleration_count,
           sudden_movement_count,
           valid_gps_samples`,
        [
          firebaseUid,
          distance_km,
          max_speed_kmh,
          driving_score,
          harsh_braking_count,
          rapid_acceleration_count,
          sudden_movement_count,
          valid_gps_samples
        ]
      );

      // Ensure the authenticated driver has an active trip.
      if (result.rows.length === 0) {
        await client.query("ROLLBACK");

        res.status(404).json({
          message: "No active trip found"
        });
        return;
      }

      const trip = result.rows[0];

      // Save GPS coordinates associated with the completed trip.
      if (route.length > 0) {
        const latitudes = route.map(point => point.latitude);
        const longitudes = route.map(point => point.longitude);
        const speeds = route.map(point => point.speedKmh);
        const accuracies = route.map(point => point.accuracy);

        // Convert timestamps into PostgreSQL-compatible dates.
        const timestamps = route.map(point =>
          new Date(point.timestamp).toISOString()
        );

        // Insert all GPS coordinates in a single database query.
        await client.query(
          `INSERT INTO public.trip_locations (
             trip_id,
             latitude,
             longitude,
             speed_kmh,
             accuracy_m,
             recorded_at
           )
           SELECT $1, *
           FROM UNNEST(
             $2::double precision[],
             $3::double precision[],
             $4::double precision[],
             $5::double precision[],
             $6::timestamptz[]
           )`,
          [
            trip.id,
            latitudes,
            longitudes,
            speeds,
            accuracies,
            timestamps
          ]
        );
      }

      // Permanently save both statistics and GPS coordinates.
      await client.query("COMMIT");

      console.log(
        `Trip ${trip.id} completed with ${route.length} GPS coordinates`
      );

      res.status(200).json({
        message: "Trip ended successfully",
        trip,
        saved_route_points: route.length
      });

    } catch (error) {
      // Undo database changes if any operation fails.
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }

      console.error("End Trip error:", error);

      res.status(500).json({
        message: "Failed to end trip"
      });

    } finally {
      // Return the database connection to the pool.
      client.release();
    }
  });

// Retrieve completed trips for the authenticated driver.
router.get("/history", verifyFirebaseToken, async (req, res) => {
  const firebaseUid = (req as AuthenticatedRequest).firebaseUid;

  if (!firebaseUid) {
    res.status(401).json({
      message: "User is not authenticated"
    });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT
         id,
         driver_id,
         status,
         started_at,
         ended_at,
         distance_km,
         max_speed_kmh,
         driving_score,
         harsh_braking_count,
         rapid_acceleration_count,
         sudden_movement_count,
         valid_gps_samples
       FROM public.trips
       WHERE driver_id = (
         SELECT id
         FROM public.users
         WHERE firebase_uid = $1
       )
       AND status = 'completed'
       ORDER BY ended_at DESC`,
      [firebaseUid]
    );

    res.status(200).json({
      message: "Trip history retrieved successfully",
      trips: result.rows
    });

  } catch (error) {
    console.error("Trip History error:", error);

    res.status(500).json({
      message: "Failed to retrieve trip history"
    });
  }
});

// Retrieve the saved GPS route for a completed trip.
router.get("/:tripId/route", verifyFirebaseToken, async (req, res) => {
  const firebaseUid = (req as AuthenticatedRequest).firebaseUid;
  const tripId = req.params.tripId;

  // Ensure the user is authenticated.
  if (!firebaseUid) {
    res.status(401).json({
      message: "User is not authenticated"
    });
    return;
  }

  // Validate the requested trip ID.
  if (
    typeof tripId !== "string" ||
    !/^[1-9]\d*$/.test(tripId) ||
    !Number.isSafeInteger(Number(tripId))
  ) {
    res.status(400).json({
      message: "Invalid trip ID"
    });
    return;
  }

  try {
    // Verify that the trip belongs to the authenticated driver.
    const tripResult = await pool.query(
      `SELECT t.id
       FROM public.trips t
       INNER JOIN public.users u
         ON t.driver_id = u.id
       WHERE t.id = $1
         AND u.firebase_uid = $2
         AND t.status = 'completed'`,
      [tripId, firebaseUid]
    );

    if (tripResult.rows.length === 0) {
      res.status(404).json({
        message: "Trip not found"
      });
      return;
    }

    // Retrieve GPS coordinates in chronological order.
    const routeResult = await pool.query(
      `SELECT
         latitude,
         longitude,
         speed_kmh,
         accuracy_m,
         recorded_at
       FROM public.trip_locations
       WHERE trip_id = $1
       ORDER BY recorded_at ASC, id ASC`,
      [tripId]
    );

    // Return the saved driving route.
    res.status(200).json({
      message: "Trip route retrieved successfully",
      trip_id: tripId,
      total_points: routeResult.rows.length,
      route: routeResult.rows
    });

  } catch (error) {
    console.error("Trip Route error:", error);

    res.status(500).json({
      message: "Failed to retrieve trip route"
    });
  }
});

export default router;
