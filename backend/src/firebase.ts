
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

// Load Firebase credentials from the environment in production,
// or from the local secret file during development.
function loadServiceAccount() {
  const credentials = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (credentials) {
    return JSON.parse(credentials);
  }

  const serviceAccountPath = path.join(
    process.cwd(),
    "secrets",
    "firebase-service-account.json"
  );

  if (!fs.existsSync(serviceAccountPath)) {
    throw new Error("Firebase service account credentials are missing");
  }

  return JSON.parse(
    fs.readFileSync(serviceAccountPath, "utf8")
  );
}

// Initialize Firebase Admin only once.
if (getApps().length === 0) {
  initializeApp({
    credential: cert(loadServiceAccount())
  });
}

export const adminAuth = getAuth();
