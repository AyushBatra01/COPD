import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  CalendarDays,
  ClipboardPlus,
  HeartPulse,
  LogOut,
  ShieldCheck,
  Stethoscope,
  UserRound,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import "./styles.css";

const today = new Date().toISOString().slice(0, 10);

const symptomFields = [
  ["shortness_of_breath", "Shortness of breath"],
  ["wheezing", "Wheezing"],
  ["cough", "Cough"],
  ["sputum", "Mucus / sputum"],
  ["fatigue", "Fatigue"]
];

function App() {
  const [auth, setAuth] = useState(() => {
    const stored = localStorage.getItem("copd-auth");
    return stored ? JSON.parse(stored) : null;
  });

  const handleAuth = (nextAuth) => {
    localStorage.setItem("copd-auth", JSON.stringify(nextAuth));
    setAuth(nextAuth);
  };

  const logout = () => {
    localStorage.removeItem("copd-auth");
    setAuth(null);
  };

  if (!auth) return <Login onAuth={handleAuth} />;

  return (
    <AppShell user={auth.user} onLogout={logout}>
      {auth.user.role === "patient" ? <PatientApp auth={auth} /> : <ClinicianApp auth={auth} />}
    </AppShell>
  );
}

function api(auth, path, options = {}) {
  return fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(auth?.token ? { Authorization: `Bearer ${auth.token}` } : {}),
      ...options.headers
    }
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Something went wrong.");
    return data;
  });
}

function Login({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "patient@example.com",
    password: "Patient123!",
    date_of_birth: ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api(null, mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        body: JSON.stringify(form)
      });
      onAuth(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand-row">
          <span className="brand-mark"><HeartPulse size={32} /></span>
          <div>
            <h1>COPD Care</h1>
            <p>Daily symptom tracking for patients and care teams.</p>
          </div>
        </div>

        <div className="segmented" role="tablist" aria-label="Sign in mode">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")} type="button">
            Sign in
          </button>
          <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")} type="button">
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="form-stack">
          {mode === "register" && (
            <>
              <label>
                Full name
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
              <label>
                Date of birth
                <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
              </label>
            </>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label>
            Password
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary-btn" type="submit" disabled={busy}>
            <ShieldCheck size={22} /> {busy ? "Please wait..." : mode === "login" ? "Sign in securely" : "Create patient account"}
          </button>
        </form>

        <div className="demo-note">
          Demo clinician: <strong>clinician@example.com</strong> / <strong>Clinician123!</strong>
        </div>
      </section>
    </main>
  );
}

function AppShell({ user, onLogout, children }) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mini">
          <HeartPulse size={28} />
          <span>COPD Care</span>
        </div>
        <div className="user-strip">
          <span><UserRound size={18} /> {user.name}</span>
          <button className="icon-btn" type="button" onClick={onLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={22} />
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}

function PatientApp({ auth }) {
  const [entries, setEntries] = useState([]);
  const [trendIndex, setTrendIndex] = useState(0);
  const [hospitalizations, setHospitalizations] = useState([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    entry_date: today,
    shortness_of_breath: 2,
    wheezing: 2,
    cough: 2,
    sputum: 2,
    fatigue: 2,
    inhaler_use: 2,
    oxygen_saturation: "",
    notes: ""
  });

  const symptomOptions = [
    {
      label: "Shortness of breath",
      key: "shortness_of_breath",
      color: "#0f766e",
      domain: [1, 5]
    },
    {
      label: "Wheezing",
      key: "wheezing",
      color: "#0f766e",
      domain: [1, 5]
    },
    {
      label: "Cough",
      key: "cough",
      color: "#0f766e",
      domain: [1, 5]
    },
    {
      label: "Mucus / Sputum",
      key: "sputum",
      color: "#0f766e",
      domain: [1, 5]
    },
    {
      label: "Fatigue",
      key: "fatigue",
      color: "#0f766e",
      domain: [1, 5]
    },
    {
      label: "Inhaler use",
      key: "inhaler_use",
      color: "#0f766e",
      domain: [0, 12]
    },
    {
      label: "Oxygen saturation",
      key: "oxygen_saturation",
      color: "#0f766e",
      domain: [50, 100]
    }
  ];

  const load = async () => {
    const data = await api(auth, "/api/patient/entries");
    setEntries(data.entries);
    setHospitalizations(data.hospitalizations);
  };

  useEffect(() => {
    load();
  }, []);

  const showPreviousTrend = () => {
    setTrendIndex((prev) =>
      prev === 0 ? symptomOptions.length - 1 : prev - 1
    );
  };

  const showNextTrend = () => {
    setTrendIndex((prev) =>
      prev === symptomOptions.length - 1 ? 0 : prev + 1
    );
  };

  const latest = entries.at(-1);
  const trendData = entries.map((entry) => ({
    date: shortDate(entry.entry_date),
    ...entry
  }));
  const currentTrend = symptomOptions[trendIndex];

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      inhaler_use: Number(form.inhaler_use),
      oxygen_saturation: form.oxygen_saturation ? Number(form.oxygen_saturation) : null
    };
    await api(auth, "/api/patient/entries", { method: "POST", body: JSON.stringify(payload) });
    setMessage("Saved. Your care dashboard has been updated.");
    await load();
  };

  return (
    <main className="page-grid">
      <section className="content-column">
        <div className="hero-band">
          <div>
            <p className="eyebrow">Today</p>
            <h2>How is your breathing?</h2>
            <p>Use the large controls below. A higher number means the symptom is stronger today.</p>
          </div>
          <RiskBadge entry={latest} />
        </div>

        <form className="entry-panel" onSubmit={submit}>
          <label className="date-field">
            <CalendarDays size={22} />
            Entry date
            <input type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />
          </label>

          <div className="scale-grid">
            {symptomFields.map(([key, label]) => (
              <ScaleControl key={key} label={label} value={form[key]} onChange={(value) => setForm({ ...form, [key]: value })} />
            ))}
          </div>

          <div className="two-fields">
            <label>
              Rescue inhaler uses today
              <input min="0" max="12" type="number" value={form.inhaler_use} onChange={(e) => setForm({ ...form, inhaler_use: e.target.value })} />
            </label>
            <label>
              Oxygen saturation, optional
              <input min="50" max="100" type="number" placeholder="95" value={form.oxygen_saturation} onChange={(e) => setForm({ ...form, oxygen_saturation: e.target.value })} />
            </label>
          </div>

          <label>
            Notes, optional
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Anything different today?" />
          </label>

          {message && <p className="success">{message}</p>}
          <button className="primary-btn" type="submit"><ClipboardPlus size={22} /> Save today's check-in</button>
        </form>
      </section>

      <aside className="dashboard-column">
        <TrendPanel title="Risk score trend" data={trendData} lineKey="risk_score" color="#c2410c" />
        <div className="trend-panel-container">
          <div className="trend-selector">
            <button onClick={showPreviousTrend}>
              <ChevronLeft size={20} />
            </button>
            <h3>{currentTrend.label} trend</h3>
            <button onClick={showNextTrend}>
              <ChevronRight size={20} />
            </button>
          </div>
          <TrendPanel
            title=""
            data={trendData}
            lineKey={currentTrend.key}
            color={currentTrend.color}
            domain={currentTrend.domain}
          />
        </div>
        <HospitalizationReporter auth={auth} onSaved={load} hospitalizations={hospitalizations} />
      </aside>
    </main>
  );
}

function ScaleControl({ label, value, onChange }) {
  return (
    <fieldset className="scale-control">
      <legend>{label}</legend>
      <div>
        {[1, 2, 3, 4, 5].map((number) => (
          <button
            type="button"
            key={number}
            className={Number(value) === number ? "selected" : ""}
            onClick={() => onChange(number)}
            aria-pressed={Number(value) === number}
          >
            {number}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function RiskBadge({ entry }) {
  if (!entry) {
    return (
      <div className="risk-badge empty">
        <Activity size={30} />
        <span>No score yet</span>
      </div>
    );
  }
  return (
    <div className={`risk-badge ${entry.risk_level}`}>
      <Activity size={30} />
      <strong>{entry.risk_score}</strong>
      <span>{entry.risk_level} risk</span>
    </div>
  );
}

function TrendPanel({ title, data, lineKey, color, domain = [0, 100] }) {
  return (
    <section className="trend-panel">
      <h3>{title}</h3>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 18, bottom: 0, left: -18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#d7ddd8" />
            <XAxis dataKey="date" tick={{ fontSize: 12 }} />
            <YAxis domain={domain} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey={lineKey} stroke={color} strokeWidth={3} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function HospitalizationReporter({ auth, onSaved, hospitalizations }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ admitted_on: today, discharged_on: "", reason: "", notes: "" });

  const submit = async (event) => {
    event.preventDefault();
    await api(auth, "/api/patient/hospitalizations", { method: "POST", body: JSON.stringify(form) });
    setOpen(false);
    await onSaved();
  };

  return (
    <section className="trend-panel">
      <h3>Hospitalizations</h3>
      <p className="small-text">{hospitalizations.length ? `${hospitalizations.length} event(s) recorded.` : "No hospitalizations recorded."}</p>
      <button className="secondary-btn" type="button" onClick={() => setOpen(!open)}>
        <Stethoscope size={20} /> Report hospitalization
      </button>
      {open && (
        <form className="mini-form" onSubmit={submit}>
          <label>Admitted on<input type="date" value={form.admitted_on} onChange={(e) => setForm({ ...form, admitted_on: e.target.value })} /></label>
          <label>Discharged on<input type="date" value={form.discharged_on} onChange={(e) => setForm({ ...form, discharged_on: e.target.value })} /></label>
          <label>Reason<input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
          <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <button className="primary-btn compact" type="submit">Save event</button>
        </form>
      )}
    </section>
  );
}

function ClinicianApp({ auth }) {
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);

  const loadPatients = async () => {
    const data = await api(auth, "/api/clinician/patients");
    setPatients(data.patients);
    if (!selectedId && data.patients[0]) setSelectedId(data.patients[0].id);
  };

  useEffect(() => {
    loadPatients();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api(auth, `/api/clinician/patients/${selectedId}`).then(setDetail);
  }, [selectedId]);

  const selected = patients.find((patient) => patient.id === selectedId);
  const highRiskCount = patients.filter((patient) => patient.risk_level === "high").length;
  const trendData = (detail?.entries || []).map((entry) => ({ date: shortDate(entry.entry_date), risk: entry.risk_score }));

  return (
    <main className="clinician-page">
      <section className="admin-summary">
        <div>
          <p className="eyebrow">Clinician dashboard</p>
          <h2>Prioritize patients who need attention</h2>
        </div>
        <div className="summary-stat">
          <strong>{highRiskCount}</strong>
          <span>high risk</span>
        </div>
        <div className="summary-stat">
          <strong>{patients.length}</strong>
          <span>patients</span>
        </div>
      </section>

      <section className="admin-layout">
        <div className="patient-list">
          {patients.map((patient) => (
            <button key={patient.id} className={patient.id === selectedId ? "patient-row selected" : "patient-row"} onClick={() => setSelectedId(patient.id)}>
              <span>
                <strong>{patient.name}</strong>
                <small>{patient.entry_date ? `Last check-in ${shortDate(patient.entry_date)}` : "No check-ins yet"}</small>
              </span>
              <RiskPill level={patient.risk_level} score={patient.risk_score} />
            </button>
          ))}
        </div>

        <div className="patient-detail">
          {selected && (
            <>
              <div className="detail-header">
                <div>
                  <h3>{selected.name}</h3>
                  <p>{selected.email}</p>
                </div>
                <RiskPill level={selected.risk_level} score={selected.risk_score} />
              </div>
              <TrendPanel title="Risk history" data={trendData} lineKey="risk" color="#c2410c" />
              <ClinicianHospitalizationForm auth={auth} patient={selected} onSaved={async () => {
                await loadPatients();
                const data = await api(auth, `/api/clinician/patients/${selected.id}`);
                setDetail(data);
              }} />
              <div className="events-list">
                <h3>Hospitalization events</h3>
                {(detail?.hospitalizations || []).map((event) => (
                  <div className="event-row" key={event.id}>
                    <strong>{event.admitted_on}</strong>
                    <span>{event.reason || "No reason listed"}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function ClinicianHospitalizationForm({ auth, patient, onSaved }) {
  const [form, setForm] = useState({ admitted_on: today, discharged_on: "", reason: "", notes: "" });

  const submit = async (event) => {
    event.preventDefault();
    await api(auth, "/api/patient/hospitalizations", {
      method: "POST",
      body: JSON.stringify({ ...form, user_id: patient.id })
    });
    await onSaved();
  };

  return (
    <form className="clinician-form" onSubmit={submit}>
      <h3>Add hospitalization label</h3>
      <div className="two-fields">
        <label>Admitted on<input type="date" value={form.admitted_on} onChange={(e) => setForm({ ...form, admitted_on: e.target.value })} /></label>
        <label>Discharged on<input type="date" value={form.discharged_on} onChange={(e) => setForm({ ...form, discharged_on: e.target.value })} /></label>
      </div>
      <label>Reason<input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
      <button className="primary-btn compact" type="submit">Save clinician entry</button>
    </form>
  );
}

function RiskPill({ level, score }) {
  const cleanLevel = level || "none";
  return <span className={`risk-pill ${cleanLevel}`}>{score ?? "--"} {cleanLevel}</span>;
}

function shortDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

createRoot(document.getElementById("root")).render(<App />);
