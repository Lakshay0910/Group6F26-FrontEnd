import { TRIPS_API_URL } from "../config/api";

// Represents a GPS coordinate retrieved from the database.
export type SavedRoutePoint = {
    latitude: number;
    longitude: number;
    speed_kmh: number | null;
    accuracy_m: number | null;
    recorded_at: string;
  };

  // Backend address for local development.
  const API_URL = TRIPS_API_URL;

  // Retrieve the recorded GPS route for a completed trip.
  export async function getTripRoute(
    tripId: number,
    token: string
  ): Promise<SavedRoutePoint[]> {

    // Send an authenticated request to the backend.
    const response = await fetch(
      `${API_URL}/${tripId}/route`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    // Handle unsuccessful requests.
    if (!response.ok) {
      throw new Error(
        data.message || "Failed to retrieve trip route"
      );
    }

    // Ensure the backend returned a route array.
    if (!Array.isArray(data.route)) {
      throw new Error("Invalid route received from server");
    }

    // Return the saved GPS coordinates.
    return data.route;
  }