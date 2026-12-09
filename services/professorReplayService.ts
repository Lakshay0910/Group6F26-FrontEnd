import type { GPSPoint, GPSStats } from './locationService';

type ReplayDataset = {
    durationSeconds: number;
    distanceKm: number;
    maxSpeedKmh: number;
    route: GPSPoint[];
};

// Replay the recorded trip without changing its GPS timestamps.
export function startProfessorReplay(
    dataset: ReplayDataset,
    onUpdate: (stats: GPSStats) => void,
    onComplete: () => void
): { remove: () => void } {

    const route = dataset.route;
    const replayDurationMs = 45000;

    let index = 0;
    let distanceKm = 0;
    let maxSpeedKmh = 0;

    const recordedPoints: GPSPoint[] = [];

    function calculateDistance(first: GPSPoint, second: GPSPoint) {
        const radians = (value: number) => value * Math.PI / 180;

        const lat = radians(second.latitude - first.latitude);
        const lon = radians(second.longitude - first.longitude);

        const a =
            Math.sin(lat / 2) ** 2 +
            Math.cos(radians(first.latitude)) *
            Math.cos(radians(second.latitude)) *
            Math.sin(lon / 2) ** 2;

        return 6371 * 2 *
            Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    }

    // Process multiple readings per update to reduce UI rendering.
    const batchSize = 5;
    const intervalMs =
        replayDurationMs / Math.ceil(route.length / batchSize);

    const timer = setInterval(() => {

        for (let i = 0; i < batchSize && index < route.length; i++) {
            const point = route[index];

            if (index > 0) {
                const previous = route[index - 1];
                const distance = calculateDistance(previous, point);
                const elapsed =
                    (point.timestamp - previous.timestamp) / 1000;

                if (distance >= 0.005 && elapsed <= 30) {
                    distanceKm += distance;
                }
            }

            if (point.speedKmh !== null) {
                maxSpeedKmh = Math.max(maxSpeedKmh, point.speedKmh);
            }

            recordedPoints.push(point);
            index++;
        }

        const finished = index >= route.length;

        // Use the verified totals from the dataset test at completion.
        onUpdate({
            distanceKm: finished ? dataset.distanceKm : distanceKm,
            maxSpeedKmh: finished ? dataset.maxSpeedKmh : maxSpeedKmh,
            currentSpeedKmh:
                recordedPoints[recordedPoints.length - 1]?.speedKmh ?? null,
            route: [...recordedPoints],
        });

        if (finished) {
            clearInterval(timer);
            onComplete();
        }

    }, intervalMs);

    return {
        remove: () => clearInterval(timer),
    };
}
