
import tripsRouter from "./routes/trips";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Trust the reverse proxy when deployed on Render.
if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
}

// Disable unnecessary server information.
app.disable("x-powered-by");

// Allow frontend requests.
app.use(cors());

// Limit excessive requests to the trip API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many requests. Please try again later."
  }
});

// Apply rate limiting before parsing trip request bodies.
app.use("/api/trips", apiLimiter);

// Allow larger requests containing GPS coordinates.
app.use(express.json({ limit: "5mb" }));

// Trip management endpoints.
app.use("/api/trips", tripsRouter);

// Public health endpoint for deployment monitoring.
app.get("/api/health", (req, res) => {
  res.json({
    message: "DriveWise backend is running!",
    status: "ok"
  });
});

// Start the backend server.
app.listen(PORT, "0.0.0.0", () => {
  console.log(`DriveWise server running on port ${PORT}`);
});
