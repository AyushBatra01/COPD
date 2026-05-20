import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { db, calculateRiskScore } from "./db.js";
import { requireAuth, requireRole, signUser } from "./auth.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json());

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  date_of_birth: user.date_of_birth
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email || "");

  if (!user || !bcrypt.compareSync(password || "", user.password_hash)) {
    return res.status(401).json({ message: "Incorrect email or password." });
  }

  res.json({ token: signUser(user), user: publicUser(user) });
});

app.post("/api/auth/register", (req, res) => {
  const { name, email, password, date_of_birth } = req.body;

  if (!name || !email || !password || password.length < 8) {
    return res.status(400).json({ message: "Name, email, and an 8+ character password are required." });
  }

  try {
    const passwordHash = bcrypt.hashSync(password, 12);
    const result = db
      .prepare("INSERT INTO users (name, email, password_hash, role, date_of_birth) VALUES (?, ?, ?, 'patient', ?)")
      .run(name.trim(), email.trim().toLowerCase(), passwordHash, date_of_birth || null);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).json({ token: signUser(user), user: publicUser(user) });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    res.status(500).json({ message: "Could not create account." });
  }
});

app.get("/api/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ user: publicUser(user) });
});

app.get("/api/patient/entries", requireAuth, requireRole("patient"), (req, res) => {
  const entries = db
    .prepare("SELECT * FROM symptom_entries WHERE user_id = ? ORDER BY entry_date ASC")
    .all(req.user.id);
  const hospitalizations = db
    .prepare("SELECT * FROM hospitalizations WHERE user_id = ? ORDER BY admitted_on DESC")
    .all(req.user.id);
  res.json({ entries, hospitalizations });
});

app.post("/api/patient/entries", requireAuth, requireRole("patient"), (req, res) => {
  const entry = {
    entry_date: req.body.entry_date,
    shortness_of_breath: req.body.shortness_of_breath,
    wheezing: req.body.wheezing,
    cough: req.body.cough,
    sputum: req.body.sputum,
    fatigue: req.body.fatigue,
    inhaler_use: req.body.inhaler_use,
    oxygen_saturation: req.body.oxygen_saturation || null,
    notes: req.body.notes || ""
  };

  if (!entry.entry_date) {
    return res.status(400).json({ message: "Entry date is required." });
  }

  const risk = calculateRiskScore(entry);
  db.prepare(`
    INSERT INTO symptom_entries (
      user_id, entry_date, shortness_of_breath, wheezing, cough, sputum, fatigue,
      inhaler_use, oxygen_saturation, notes, risk_score, risk_level
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    req.user.id,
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

  const saved = db
    .prepare("SELECT * FROM symptom_entries WHERE user_id = ? AND entry_date = ?")
    .get(req.user.id, entry.entry_date);
  res.status(201).json({ entry: saved });
});

app.post("/api/patient/hospitalizations", requireAuth, (req, res) => {
  const isClinician = ["clinician", "admin"].includes(req.user.role);
  const userId = isClinician ? Number(req.body.user_id) : req.user.id;
  const { admitted_on, discharged_on, reason, notes } = req.body;

  if (!userId || !admitted_on) {
    return res.status(400).json({ message: "Patient and admitted date are required." });
  }

  if (!isClinician && userId !== req.user.id) {
    return res.status(403).json({ message: "You can only report your own hospitalization." });
  }

  const result = db
    .prepare(`
      INSERT INTO hospitalizations (user_id, reported_by_user_id, admitted_on, discharged_on, reason, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(userId, req.user.id, admitted_on, discharged_on || null, reason || "", notes || "");

  const hospitalization = db.prepare("SELECT * FROM hospitalizations WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ hospitalization });
});

app.get("/api/clinician/patients", requireAuth, requireRole("clinician", "admin"), (_req, res) => {
  const patients = db.prepare(`
    SELECT
      users.id,
      users.name,
      users.email,
      users.date_of_birth,
      latest.entry_date,
      latest.risk_score,
      latest.risk_level,
      latest.shortness_of_breath,
      latest.inhaler_use,
      (
        SELECT COUNT(*) FROM hospitalizations h WHERE h.user_id = users.id
      ) AS hospitalization_count
    FROM users
    LEFT JOIN symptom_entries latest
      ON latest.id = (
        SELECT id FROM symptom_entries se
        WHERE se.user_id = users.id
        ORDER BY entry_date DESC
        LIMIT 1
      )
    WHERE users.role = 'patient'
    ORDER BY
      CASE latest.risk_level WHEN 'high' THEN 1 WHEN 'moderate' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
      latest.risk_score DESC,
      users.name ASC
  `).all();

  res.json({ patients });
});

app.get("/api/clinician/patients/:id", requireAuth, requireRole("clinician", "admin"), (req, res) => {
  const patient = db.prepare("SELECT id, name, email, date_of_birth FROM users WHERE id = ? AND role = 'patient'").get(req.params.id);
  if (!patient) return res.status(404).json({ message: "Patient not found." });

  const entries = db.prepare("SELECT * FROM symptom_entries WHERE user_id = ? ORDER BY entry_date ASC").all(req.params.id);
  const hospitalizations = db.prepare("SELECT * FROM hospitalizations WHERE user_id = ? ORDER BY admitted_on DESC").all(req.params.id);
  res.json({ patient, entries, hospitalizations });
});

app.use((_req, res) => {
  res.status(404).json({ message: "Not found." });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`COPD Care API listening on http://127.0.0.1:${port}`);
});
