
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

  const {
    distance_km = null,
    max_speed_kmh = null,
    driving_score = null,
    harsh_braking_count = null,
    rapid_acceleration_count = null,
    sudden_movement_count = null,
    valid_gps_samples = null
  } = req.body ?? {};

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

  try {
    const result = await pool.query(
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

    if (result.rows.length === 0) {
      res.status(404).json({
        message: "No active trip found"
      });
      return;
    }

    res.status(200).json({
      message: "Trip ended successfully",
      trip: result.rows[0]
    });

  } catch (error) {
    console.error("End Trip error:", error);

    res.status(500).json({
      message: "Failed to end trip"
    });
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

export default router;
