import { readFileSync } from 'node:fs';
import { calculateDrivingScore } from '../services/drivingScoreService.ts';
import type { GPSPoint } from '../services/locationService.ts';

// Read the professor's CSV dataset.
const csv = readFileSync(
    'tests/fixtures/Test Trip-2026-09-12.csv',
    'utf8'
);

const rows = csv.trim().split(/\r?\n/).slice(1);

const route: GPSPoint[] = [];

let previousPoint: GPSPoint | null = null;
let distanceKm = 0;
let maxSpeedKmh = 0;
let duplicateTimestamps = 0;
let rejectedJumps = 0;

// Same Haversine calculation used by locationService.ts.
function calculateDistance(first: GPSPoint, second: GPSPoint): number {
    const toRadians = (degrees: number) =>
        degrees * Math.PI / 180;

    const latDiff = toRadians(second.latitude - first.latitude);
    const lonDiff = toRadians(second.longitude - first.longitude);

    const a =
        Math.sin(latDiff / 2) ** 2 +
        Math.cos(toRadians(first.latitude)) *
        Math.cos(toRadians(second.latitude)) *
        Math.sin(lonDiff / 2) ** 2;

    return 6371 * 2 *
        Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

// Convert CSV records into the application's GPSPoint format.
for (const row of rows) {
    const match = row.match(/^"([^"]+)",([^,]+),([^,]+),([^,]*),(.+)$/);

    if (!match) {
        throw new Error(`Invalid CSV row: ${row}`);
    }

    const [, timestampText, latitude, longitude, speed] = match;

    const rawSpeed = speed.trim() === '' ? NaN : Number(speed);

    const point: GPSPoint = {
        latitude: Number(latitude),
        longitude: Number(longitude),
        speedKmh:
            Number.isFinite(rawSpeed) &&
            rawSpeed >= 0 &&
            rawSpeed <= 200
                ? rawSpeed
                : null,

        // Assumed accuracy because the CSV does not provide it.
        accuracy: 0,

        timestamp: new Date(timestampText).getTime(),
    };

    if (
        !Number.isFinite(point.timestamp) ||
        !Number.isFinite(point.latitude) ||
        !Number.isFinite(point.longitude) ||
        Math.abs(point.latitude) > 90 ||
        Math.abs(point.longitude) > 180
    ) {
        throw new Error(`Invalid GPS record: ${row}`);
    }

    if (previousPoint) {
        const elapsedSeconds =
            (point.timestamp - previousPoint.timestamp) / 1000;

        // Same timestamp filter as the location service.
        if (elapsedSeconds <= 0) {
            duplicateTimestamps++;
            continue;
        }

        const distance = calculateDistance(previousPoint, point);

        const estimatedSpeed =
            (distance / elapsedSeconds) * 3600;

        // Reject unrealistic GPS jumps.
        if (estimatedSpeed > 200) {
            rejectedJumps++;
            previousPoint = point;
            continue;
        }

        // Apply the existing distance accumulation rules.
        if (distance >= 0.005 && elapsedSeconds <= 30) {
            distanceKm += distance;
        }
    }

    if (point.speedKmh !== null) {
        maxSpeedKmh = Math.max(maxSpeedKmh, point.speedKmh);
    }

    route.push(point);
    previousPoint = point;
}

// Run the actual production driving score algorithm.
const result = calculateDrivingScore(route, distanceKm);

const durationSeconds =
    (route[route.length - 1].timestamp - route[0].timestamp) / 1000;

// Display the testing results.
console.log('\nDRIVEWISE - PROFESSOR DATASET TEST\n');

console.table({
    'Original GPS records': rows.length,
    'Accepted GPS records': route.length,
    'Rejected timestamps': duplicateTimestamps,
    'Rejected GPS jumps': rejectedJumps,
    'Duration (seconds)': durationSeconds,
    'Distance (km)': distanceKm.toFixed(3),
    'Maximum speed (km/h)': maxSpeedKmh.toFixed(2),
    'Valid speed-change samples': result.validSamples,
    'Harsh braking events': result.harshBraking,
    'Rapid acceleration events': result.rapidAcceleration,
    'Driving score': result.score ?? 'N/A',
    'Motion sensor data': 'Unavailable',
    'GPS accuracy': 'Unavailable - assumed valid',
});

console.log('\nTest completed successfully.');

// Export the filtered dataset for application replay.
if (process.argv.includes('--export-replay')) {
    const { writeFileSync } = await import('node:fs');

    writeFileSync(
        'tests/fixtures/professorReplay.json',
        JSON.stringify({
            durationSeconds,
            distanceKm,
            maxSpeedKmh,
            route,
        })
    );

    console.log('Replay dataset exported successfully.');
}
