# COPD Care MVP

A minimum viable COPD symptom tracking application with:

- Patient login and registration
- Daily symptom input with large 1-5 controls
- Symptom and risk trend dashboards
- Rule-based hospitalization risk score
- Patient-reported and clinician-reported hospitalization events
- Clinician dashboard sorted by patient risk
- SQLite persistence for local development
- JWT auth and bcrypt password hashing

## Run Locally

```bash
npm install --legacy-peer-deps --cache /private/tmp/copd-npm-cache
npm run seed
npm run dev
```

Open:

```text
http://127.0.0.1:5173
```

Demo accounts:

```text
Patient:   patient@example.com / Patient123!
Clinician: clinician@example.com / Clinician123!
```

## Project Shape

```text
server/
  auth.js       JWT and role guards
  db.js         SQLite schema and rule-based risk score
  index.js      REST API
  seed.js       Demo users, symptoms, and hospitalization label
src/
  main.jsx      React app and screens
  styles.css    Responsive, older-user-friendly UI
```

## Mobile/App Store Path

The frontend calls a role-based REST API, so a later React Native, Expo, Swift, or Kotlin app can reuse the same backend without replacing the database or auth model. For production, move from local SQLite to a managed encrypted database such as Postgres, set a long random `JWT_SECRET`, require HTTPS, add password reset, audit logging, clinician-patient assignment rules, and HIPAA-oriented hosting/compliance controls.

## Risk Score

The MVP score is intentionally transparent and rule-based. It weights shortness of breath, wheezing, cough, sputum, fatigue, rescue inhaler use, and optional oxygen saturation. Hospitalization records are stored as future response labels for supervised ML once enough longitudinal data exists.
