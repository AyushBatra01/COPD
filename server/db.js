import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.DATABASE_PATH || path.join(__dirname, "data", "copd.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('patient', 'clinician', 'admin')),
    date_of_birth TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS symptom_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    entry_date TEXT NOT NULL,
    shortness_of_breath INTEGER NOT NULL CHECK(shortness_of_breath BETWEEN 1 AND 5),
    wheezing INTEGER NOT NULL CHECK(wheezing BETWEEN 1 AND 5),
    cough INTEGER NOT NULL CHECK(cough BETWEEN 1 AND 5),
    sputum INTEGER NOT NULL CHECK(sputum BETWEEN 1 AND 5),
    fatigue INTEGER NOT NULL CHECK(fatigue BETWEEN 1 AND 5),
    inhaler_use INTEGER NOT NULL CHECK(inhaler_use BETWEEN 0 AND 12),
    oxygen_saturation INTEGER CHECK(oxygen_saturation BETWEEN 50 AND 100),
    notes TEXT,
    risk_score INTEGER NOT NULL,
    risk_level TEXT NOT NULL CHECK(risk_level IN ('low', 'moderate', 'high')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, entry_date),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS hospitalizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    reported_by_user_id INTEGER,
    admitted_on TEXT NOT NULL,
    discharged_on TEXT,
    reason TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(reported_by_user_id) REFERENCES users(id) ON DELETE SET NULL
  );
`);

export function calculateRiskScore(entry) {
  let score = 0;
  score += (Number(entry.shortness_of_breath) - 1) * 12;
  score += (Number(entry.wheezing) - 1) * 8;
  score += (Number(entry.cough) - 1) * 6;
  score += (Number(entry.sputum) - 1) * 6;
  score += (Number(entry.fatigue) - 1) * 6;
  score += Math.min(Number(entry.inhaler_use || 0), 12) * 3;

  if (entry.oxygen_saturation) {
    const sat = Number(entry.oxygen_saturation);
    if (sat < 88) score += 28;
    else if (sat < 92) score += 16;
    else if (sat < 95) score += 7;
  }

  const normalized = Math.min(100, Math.round(score));
  const risk_level = normalized >= 70 ? "high" : normalized >= 38 ? "moderate" : "low";
  return { risk_score: normalized, risk_level };
}
