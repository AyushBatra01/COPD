import bcrypt from "bcryptjs";
import { db, calculateRiskScore } from "./db.js";

const users = [
  {
    name: "Maria Johnson",
    email: "patient@example.com",
    password: "Patient123!",
    role: "patient",
    date_of_birth: "1948-03-12"
  },
  {
    name: "Dr. Lee",
    email: "clinician@example.com",
    password: "Clinician123!",
    role: "clinician",
    date_of_birth: null
  }
];

for (const user of users) {
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(user.email);
  if (!existing) {
    db.prepare(`
      INSERT INTO users (name, email, password_hash, role, date_of_birth)
      VALUES (?, ?, ?, ?, ?)
    `).run(user.name, user.email, bcrypt.hashSync(user.password, 12), user.role, user.date_of_birth);
  }
}

const patient = db.prepare("SELECT id FROM users WHERE email = ?").get("patient@example.com");
const clinician = db.prepare("SELECT id FROM users WHERE email = ?").get("clinician@example.com");

const today = new Date();
for (let i = 13; i >= 0; i -= 1) {
  const date = new Date(today);
  date.setDate(today.getDate() - i);
  const iso = date.toISOString().slice(0, 10);
  const entry = {
    entry_date: iso,
    shortness_of_breath: Math.min(5, 2 + Math.floor((13 - i) / 5)),
    wheezing: i < 4 ? 4 : 2,
    cough: i < 5 ? 4 : 3,
    sputum: i < 5 ? 4 : 2,
    fatigue: i < 3 ? 4 : 2,
    inhaler_use: i < 4 ? 6 : 3,
    oxygen_saturation: i < 3 ? 91 : 95,
    notes: i === 1 ? "More shortness of breath after walking." : ""
  };
  const risk = calculateRiskScore(entry);

  db.prepare(`
    INSERT INTO symptom_entries (
      user_id, entry_date, shortness_of_breath, wheezing, cough, sputum, fatigue,
      inhaler_use, oxygen_saturation, notes, risk_score, risk_level
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, entry_date) DO UPDATE SET
      shortness_of_breath = excluded.shortness_of_breath,
      wheezing = excluded.wheezing,
      cough = excluded.cough,
      sputum = excluded.sputum,
      fatigue = excluded.fatigue,
      inhaler_use = excluded.inhaler_use,
      oxygen_saturation = excluded.oxygen_saturation,
      notes = excluded.notes,
      risk_score = excluded.risk_score,
      risk_level = excluded.risk_level,
      updated_at = datetime('now')
  `).run(
    patient.id,
    entry.entry_date,
    entry.shortness_of_breath,
    entry.wheezing,
    entry.cough,
    entry.sputum,
    entry.fatigue,
    entry.inhaler_use,
    entry.oxygen_saturation,
    entry.notes,
    risk.risk_score,
    risk.risk_level
  );
}

db.prepare(`
  INSERT OR IGNORE INTO hospitalizations (id, user_id, reported_by_user_id, admitted_on, discharged_on, reason, notes)
  VALUES (1, ?, ?, ?, ?, ?, ?)
`).run(patient.id, clinician.id, "2026-04-18", "2026-04-21", "COPD exacerbation 1", "Seed event for model response tracking.");

db.prepare(`
  INSERT OR IGNORE INTO hospitalizations (id, user_id, reported_by_user_id, admitted_on, discharged_on, reason, notes)
  VALUES (2, ?, ?, ?, ?, ?, ?)
`).run(patient.id, clinician.id, "2026-05-13", "2026-05-16", "COPD exacerbation 2", "Seed event for model response tracking.");

console.log("Seeded demo accounts:");
console.log("patient@example.com / Patient123!");
console.log("clinician@example.com / Clinician123!");