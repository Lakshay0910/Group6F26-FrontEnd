
-- Extend the existing trips table with driving statistics.
-- Existing trip records will retain NULL values.

ALTER TABLE public.trips

    -- Total distance travelled in kilometres.
    ADD COLUMN distance_km DOUBLE PRECISION,

    -- Maximum recorded GPS speed in km/h.
    ADD COLUMN max_speed_kmh DOUBLE PRECISION,

    -- Calculated driving score between 0 and 100.
    ADD COLUMN driving_score INTEGER,

    -- Number of detected harsh braking events.
    ADD COLUMN harsh_braking_count INTEGER,

    -- Number of detected rapid acceleration events.
    ADD COLUMN rapid_acceleration_count INTEGER,

    -- Number of sudden movements detected by motion sensors.
    ADD COLUMN sudden_movement_count INTEGER,

    -- Number of usable GPS speed comparisons.
    ADD COLUMN valid_gps_samples INTEGER;


-- Add constraints to prevent invalid driving statistics.

ALTER TABLE public.trips

    ADD CONSTRAINT valid_trip_distance
        CHECK (
            distance_km >= 0
            AND distance_km < 'Infinity'::DOUBLE PRECISION
        ),

    ADD CONSTRAINT valid_max_speed
        CHECK (max_speed_kmh BETWEEN 0 AND 200),

    ADD CONSTRAINT valid_driving_score
        CHECK (driving_score BETWEEN 0 AND 100),

    ADD CONSTRAINT valid_harsh_braking_count
        CHECK (harsh_braking_count >= 0),

    ADD CONSTRAINT valid_rapid_acceleration_count
        CHECK (rapid_acceleration_count >= 0),

    ADD CONSTRAINT valid_sudden_movement_count
        CHECK (sudden_movement_count >= 0),

    ADD CONSTRAINT valid_gps_sample_count
        CHECK (valid_gps_samples >= 0);


-- Extend GPS location records with additional measurements.

ALTER TABLE public.trip_locations

    -- Speed recorded at this GPS point.
    ADD COLUMN speed_kmh DOUBLE PRECISION,

    -- Estimated GPS accuracy in metres.
    ADD COLUMN accuracy_m DOUBLE PRECISION;


-- Validate individual GPS measurements.

ALTER TABLE public.trip_locations

    ADD CONSTRAINT valid_location_speed
        CHECK (speed_kmh BETWEEN 0 AND 200),

    ADD CONSTRAINT valid_location_accuracy
        CHECK (accuracy_m BETWEEN 0 AND 25);
