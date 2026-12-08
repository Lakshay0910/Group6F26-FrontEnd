
// Use the configured backend URL or localhost for development.
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

// Shared endpoint for all trip-related requests.
export const TRIPS_API_URL = `${API_BASE_URL}/api/trips`;
