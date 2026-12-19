# 04 · Frontend — React JS + HTML + CSS (Glass UI, Blue + White)

JavaScript only (no TypeScript). Built with Vite. Follows `02_UI_UX_GLASS_DESIGN.md`.

## 1. Create the project
```bash
npm create vite@latest smart-attendance-web -- --template react
cd smart-attendance-web
npm install
npm install lucide-react @react-oauth/google
```
Create `.env`:
```
VITE_API_URL=https://localhost:7001/api
```
(Use the port printed by `dotnet run`.)

## 2. Folder structure
```
src/
├─ main.jsx
├─ App.jsx
├─ api.js
├─ styles.css
├─ components/
│  ├─ Logo.jsx
│  ├─ BottomNav.jsx
│  └─ Toast.jsx
└─ screens/
   ├─ LoadingScreen.jsx
   ├─ Login.jsx
   ├─ Register.jsx
   ├─ Home.jsx
   ├─ Mark.jsx          ← Regular + Period, also used (read-only) for Attendance View
   ├─ Students.jsx
   └─ Website.jsx
```

## 3. src/main.jsx
```jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
```
Add Inter in `index.html` `<head>`:
```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

## 4. src/api.js
```js
const API = import.meta.env.VITE_API_URL;

export const getToken = () =>
  localStorage.getItem("sa_token") || sessionStorage.getItem("sa_token");

export const getUser = () => {
  const raw = localStorage.getItem("sa_user") || sessionStorage.getItem("sa_user");
  return raw ? JSON.parse(raw) : null;
};

export function saveSession(auth, remember) {
  const store = remember ? localStorage : sessionStorage;
  store.setItem("sa_token", auth.token);
  store.setItem("sa_user", JSON.stringify({ fullName: auth.fullName, email: auth.email }));
}

export function clearSession() {
  ["sa_token", "sa_user"].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 401 && token) {
    clearSession();
    window.location.reload();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  config: () => request("/config/public"),
  login: (identifier, password) => post("/auth/login", { identifier, password }),
  register: (body) => post("/auth/register", body),
  google: (idToken) => post("/auth/google", { idToken }),
  classes: () => request("/classes"),
  students: (classId) => request(`/classes/${classId}/students`),
  history: (studentId) => request(`/classes/student/${studentId}/history`),
  getRegular: (classId, date, session) =>
    request(`/attendance/regular?classId=${classId}&date=${date}&session=${session}`),
  saveRegular: (body) => post("/attendance/regular", body),
  getPeriod: (classId, date, period) =>
    request(`/attendance/period?classId=${classId}&date=${date}&period=${period}`),
  savePeriod: (body) => post("/attendance/period", body),
};
```

## 5. src/App.jsx
```jsx
import { useEffect, useState } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { api, getToken, getUser, clearSession } from "./api";
import LoadingScreen from "./screens/LoadingScreen";
import Login from "./screens/Login";
import Register from "./screens/Register";
import Home from "./screens/Home";
import Mark from "./screens/Mark";
import Students from "./screens/Students";
import Website from "./screens/Website";
import BottomNav from "./components/BottomNav";
import Toast from "./components/Toast";

export default function App() {
  const [screen, setScreen] = useState("loading");
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(getUser());
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  // Loading page: minimum 2 seconds while config loads
  useEffect(() => {
    const wait = new Promise((r) => setTimeout(r, 2000));
    api.config()
      .then(setConfig)
      .catch(() => setConfig({ googleClientId: "", websiteUrl: "", collegeName: "" }))
      .finally(() => wait.then(() => setScreen(getToken() ? "home" : "login")));
  }, []);

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2500); };
  const onAuth = (auth) => { setUser({ fullName: auth.fullName, email: auth.email }); setScreen("home"); };
  const logout = () => { clearSession(); setUser(null); setScreen("login"); };
  const common = { go: setScreen, toast: showToast, config };
  const showNav = ["home", "mark", "view", "students"].includes(screen);

  const body = (
    <div className="app">
      <div className="bg" aria-hidden="true">
        <span className="orb o1" /><span className="orb o2" />
        <span className="orb o3" /><span className="orb o4" />
      </div>

      {screen === "loading" && <LoadingScreen />}
      {screen === "login" && (
        <Login {...common} onAuth={onAuth} dark={dark} toggleDark={() => setDark(!dark)} />
      )}
      {screen === "register" && <Register {...common} onAuth={onAuth} />}
      {screen === "home" && (
        <Home {...common} user={user} dark={dark} toggleDark={() => setDark(!dark)} logout={logout} />
      )}
      {screen === "mark" && <Mark {...common} />}
      {screen === "view" && <Mark {...common} readOnly />}
      {screen === "students" && <Students {...common} />}
      {screen === "website" && <Website {...common} />}

      {showNav && <BottomNav screen={screen} go={setScreen} />}
      <Toast message={toast} />
    </div>
  );

  // Google provider needs the client id, so wrap only after config is loaded
  return config?.googleClientId
    ? <GoogleOAuthProvider clientId={config.googleClientId}>{body}</GoogleOAuthProvider>
    : body;
}
```

## 6. Components

### src/components/Logo.jsx (three blue waves, like the image)
```jsx
export default function Logo({ size = 120 }) {
  return (
    <div className="logo-card glass" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size * 0.6} height={size * 0.6}>
        <defs>
          <linearGradient id="w1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#C9D6FF" />
          </linearGradient>
          <linearGradient id="w2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4F8BFF" /><stop offset="1" stopColor="#2A55E8" />
          </linearGradient>
          <linearGradient id="w3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2A55E8" /><stop offset="1" stopColor="#1B2FC0" />
          </linearGradient>
        </defs>
        <path d="M58 6 C80 14 84 34 70 46 C62 52 56 44 60 34 C64 24 52 16 58 6Z" fill="url(#w1)" />
        <path d="M36 26 C62 34 70 58 52 74 C44 80 34 72 40 60 C46 48 28 40 36 26Z" fill="url(#w2)" />
        <path d="M16 44 C40 50 50 74 34 92 C28 96 18 90 22 80 C26 68 8 62 16 44Z" fill="url(#w3)" />
      </svg>
    </div>
  );
}
```

### src/components/BottomNav.jsx
```jsx
import { Home, ClipboardCheck, Users, Eye } from "lucide-react";

const items = [
  { id: "home", label: "Home", icon: Home },
  { id: "mark", label: "Mark", icon: ClipboardCheck },
  { id: "view", label: "View", icon: Eye },
  { id: "students", label: "Students", icon: Users },
];

export default function BottomNav({ screen, go }) {
  return (
    <nav className="bottom-nav glass">
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} className={screen === id ? "active" : ""} onClick={() => go(id)}>
          <Icon size={20} /><span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
```

### src/components/Toast.jsx
```jsx
export default function Toast({ message }) {
  return message ? <div className="toast glass">{message}</div> : null;
}
```

## 7. Screens

### src/screens/LoadingScreen.jsx
```jsx
import Logo from "../components/Logo";

export default function LoadingScreen() {
  return (
    <div className="screen center loading">
      <div className="pulse"><Logo size={140} /></div>
      <h1 className="title">Smart Attendance</h1>
      <p className="subtitle">MARK · TRACK · SIMPLIFY</p>
      <div className="progress glass"><span /></div>
    </div>
  );
}
```

### src/screens/Login.jsx (matches the uploaded image)
```jsx
import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { User, Lock, Eye, EyeOff, ArrowRight, Moon, Sun, Globe, UserPlus, Check } from "lucide-react";
import Logo from "../components/Logo";
import { api, saveSession } from "../api";

export default function Login({ go, onAuth, toast, config, dark, toggleDark }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!id.trim() || !pw) return toast("Enter your email and password");
    setBusy(true);
    try {
      const auth = await api.login(id, pw);
      saveSession(auth, remember);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    setBusy(false);
  }

  async function google(cred) {
    try {
      const auth = await api.google(cred.credential);
      saveSession(auth, remember);
      onAuth(auth);
    } catch (err) { toast(err.message); }
  }

  return (
    <div className="screen login">
      <button className="icon-btn glass top-right" onClick={toggleDark} aria-label="Toggle theme">
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <Logo size={150} />
      <h1 className="title">Welcome Back</h1>
      <p className="subtitle spaced">Sign in to continue</p>

      <form onSubmit={submit} className="stack">
        <label className="field glass">
          <User size={22} />
          <input placeholder="College Email or Employee ID" value={id}
                 onChange={(e) => setId(e.target.value)} autoComplete="username" />
        </label>

        <label className="field glass">
          <Lock size={22} />
          <input type={show ? "text" : "password"} placeholder="Password" value={pw}
                 onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          <button type="button" className="plain" onClick={() => setShow(!show)} aria-label="Show password">
            {show ? <Eye size={22} /> : <EyeOff size={22} />}
          </button>
        </label>

        <div className="row between">
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span className="box"><Check size={16} /></span> Remember Me
          </label>
          <button type="button" className="link"
                  onClick={() => toast("Use Google sign-in with your college account, or contact your admin to reset.")}>
            Forgot Password?
          </button>
        </div>

        <button className="btn-primary" disabled={busy}>
          <span>{busy ? "Signing in…" : "Login"}</span>
          <span className="arrow"><ArrowRight size={20} /></span>
        </button>
      </form>

      <div className="divider"><span>OR CONTINUE WITH</span></div>

      <div className="tiles">
        <div className="tile glass" title="Google">
          <GoogleLogin onSuccess={google} onError={() => toast("Google sign-in failed")}
                       type="icon" shape="square" theme="outline" size="large" />
        </div>
        <button className="tile glass" title="College Website" onClick={() => go("website")}>
          <Globe size={28} />
        </button>
        <button className="tile glass" title="Create Account" onClick={() => go("register")}>
          <UserPlus size={28} />
        </button>
      </div>

      <p className="tagline">MARK • TRACK • SIMPLIFY</p>
    </div>
  );
}
```

### src/screens/Register.jsx
```jsx
import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { api, saveSession } from "../api";

export default function Register({ go, onAuth, toast, config }) {
  const [f, setF] = useState({ fullName: "", employeeId: "", department: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (Object.values(f).some((v) => !v.trim())) return toast("Fill all the fields");
    if (config?.emailDomain && !f.email.toLowerCase().endsWith("@" + config.emailDomain))
      return toast(`Use your @${config.emailDomain} email`);
    if (f.password.length < 8) return toast("Password needs at least 8 characters");
    if (f.password !== f.confirm) return toast("Passwords do not match");
    setBusy(true);
    try {
      const auth = await api.register(f);
      saveSession(auth, true);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    setBusy(false);
  }

  async function google(cred) {
    try {
      const auth = await api.google(cred.credential);
      saveSession(auth, true);
      onAuth(auth);
    } catch (err) { toast(err.message); }
  }

  return (
    <div className="screen login">
      <button className="icon-btn glass top-left" onClick={() => go("login")}><ArrowLeft size={20} /></button>
      <Logo size={110} />
      <h1 className="title">Create Account</h1>
      <p className="subtitle spaced">Faculty registration</p>

      <form onSubmit={submit} className="stack">
        <label className="field glass"><input placeholder="Full Name" value={f.fullName} onChange={set("fullName")} /></label>
        <label className="field glass"><input placeholder="Employee ID" value={f.employeeId} onChange={set("employeeId")} /></label>
        <label className="field glass"><input placeholder="Department" value={f.department} onChange={set("department")} /></label>
        <label className="field glass"><input type="email" placeholder="College Email" value={f.email} onChange={set("email")} /></label>
        <label className="field glass"><input type="password" placeholder="Password" value={f.password} onChange={set("password")} /></label>
        <label className="field glass"><input type="password" placeholder="Confirm Password" value={f.confirm} onChange={set("confirm")} /></label>
        <button className="btn-primary" disabled={busy}>
          <span>{busy ? "Creating…" : "Create Account"}</span>
          <span className="arrow"><ArrowRight size={20} /></span>
        </button>
      </form>

      <div className="divider"><span>OR</span></div>
      <div className="tiles">
        <div className="tile glass">
          <GoogleLogin onSuccess={google} onError={() => toast("Google sign-in failed")} type="icon" shape="square" size="large" />
        </div>
      </div>
      <button className="link center-link" onClick={() => go("login")}>Already have an account? Login</button>
    </div>
  );
}
```

### src/screens/Home.jsx
```jsx
import { ClipboardCheck, Users, Eye, Globe, Moon, Sun, LogOut } from "lucide-react";

export default function Home({ go, user, dark, toggleDark, logout }) {
  const cards = [
    { id: "mark", label: "Mark Attendance", icon: ClipboardCheck },
    { id: "students", label: "Students", icon: Users },
    { id: "view", label: "Attendance View", icon: Eye },
    { id: "website", label: "College Website", icon: Globe },
  ];
  const initial = (user?.fullName || "F").charAt(0).toUpperCase();

  return (
    <div className="screen with-nav">
      <header className="topbar glass">
        <div className="avatar">{initial}</div>
        <div className="who">
          <small>Welcome</small>
          <strong>{user?.fullName}</strong>
        </div>
        <button className="icon-btn glass sm" onClick={toggleDark}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <button className="icon-btn glass sm" onClick={logout} aria-label="Logout"><LogOut size={18} /></button>
      </header>

      <h2 className="section">What would you like to do?</h2>
      <div className="menu-grid">
        {cards.map(({ id, label, icon: Icon }) => (
          <button key={id} className="menu-card glass" onClick={() => go(id)}>
            <Icon size={34} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
```

### src/screens/Mark.jsx — Regular (Morning/Afternoon) + Period-wise, horizontal Present / Absent / OD
```jsx
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";

const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-MM-dd
const STATUSES = ["Present", "Absent", "OD"];

export default function Mark({ toast, readOnly = false }) {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState("regular");       // regular | period
  const [session, setSession] = useState("Morning");  // Morning | Afternoon
  const [period, setPeriod] = useState(1);
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});             // studentId -> status
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.classes().then((c) => { setClasses(c); if (c[0]) setClassId(String(c[0].id)); }).catch((e) => toast(e.message));
  }, []);

  useEffect(() => {
    if (!classId) return;
    api.students(classId).then(setStudents).catch((e) => toast(e.message));
  }, [classId]);

  // Load already-saved marks for this class/date/session or period
  useEffect(() => {
    if (!classId) return;
    const req = mode === "regular"
      ? api.getRegular(classId, date, session)
      : api.getPeriod(classId, date, period);
    req.then((rows) => {
      const m = {};
      rows.forEach((r) => (m[r.studentId] = r.status));
      setMarks(m);
    }).catch((e) => toast(e.message));
  }, [classId, date, mode, session, period]);

  const counts = useMemo(() => {
    const c = { Present: 0, Absent: 0, OD: 0, None: 0 };
    students.forEach((s) => { c[marks[s.id] || "None"]++; });
    return c;
  }, [students, marks]);

  const setAll = (status) => {
    if (readOnly) return;
    const m = {};
    students.forEach((s) => (m[s.id] = status));
    setMarks(status ? m : {});
  };

  async function save() {
    if (counts.None > 0) return toast(`${counts.None} student(s) not marked`);
    if (mode === "period" && !subject.trim()) return toast("Enter the subject");
    setSaving(true);
    try {
      const items = students.map((s) => ({ studentId: s.id, status: marks[s.id] }));
      if (mode === "regular")
        await api.saveRegular({ classSectionId: +classId, date, session, items });
      else
        await api.savePeriod({ classSectionId: +classId, date, period, subject, items });
      toast("Attendance saved");
    } catch (e) { toast(e.message); }
    setSaving(false);
  }

  return (
    <div className="screen with-nav">
      <h2 className="section">{readOnly ? "Attendance View" : "Mark Attendance"}</h2>

      <div className="controls">
        <select className="field glass plain-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.department} · Year {c.year} · {c.section}</option>
          ))}
        </select>
        <input type="date" className="field glass" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />

        <div className="seg glass">
          <button className={mode === "regular" ? "on" : ""} onClick={() => setMode("regular")}>Regular</button>
          <button className={mode === "period" ? "on" : ""} onClick={() => setMode("period")}>Period</button>
        </div>

        {mode === "regular" ? (
          <div className="seg glass">
            {["Morning", "Afternoon"].map((s) => (
              <button key={s} className={session === s ? "on" : ""} onClick={() => setSession(s)}>{s}</button>
            ))}
          </div>
        ) : (
          <>
            <div className="chips">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                <button key={p} className={"chip glass " + (period === p ? "on" : "")} onClick={() => setPeriod(p)}>P{p}</button>
              ))}
            </div>
            {!readOnly && (
              <label className="field glass">
                <input placeholder="Subject (e.g. Data Structures)" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </label>
            )}
          </>
        )}

        {!readOnly && (
          <div className="chips">
            <button className="chip glass" onClick={() => setAll("Present")}>All Present</button>
            <button className="chip glass" onClick={() => setAll("Absent")}>All Absent</button>
            <button className="chip glass" onClick={() => setAll(null)}>Clear</button>
          </div>
        )}
      </div>

      <div className="list">
        {students.map((s, i) => (
          <div key={s.id} className="student-row glass">
            <div className="info">
              <span className="no">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{s.fullName}</strong>
                <small>{s.registerNumber}</small>
              </div>
            </div>
            <div className="status-line">
              {STATUSES.map((st) => (
                <button key={st} disabled={readOnly}
                        className={`status-btn glass ${st.toLowerCase()} ${marks[s.id] === st ? "on" : ""}`}
                        onClick={() => setMarks({ ...marks, [s.id]: st })}>
                  {st}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="save-bar glass">
        <div className="counts">
          <span>P {counts.Present}</span><span>A {counts.Absent}</span><span>OD {counts.OD}</span>
        </div>
        {!readOnly && (
          <button className="btn-primary small" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save Attendance"}
          </button>
        )}
      </div>
    </div>
  );
}
```

### src/screens/Students.jsx — glass student cards + glass detail sheet
```jsx
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { api } from "../api";

export default function Students({ toast }) {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [students, setStudents] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    api.classes().then((c) => { setClasses(c); if (c[0]) setClassId(String(c[0].id)); }).catch((e) => toast(e.message));
  }, []);
  useEffect(() => { if (classId) api.students(classId).then(setStudents).catch((e) => toast(e.message)); }, [classId]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return students.filter((s) => !t || s.fullName.toLowerCase().includes(t) || s.registerNumber.toLowerCase().includes(t));
  }, [students, q]);

  async function openStudent(s) {
    setOpen(s); setHistory(null);
    try { setHistory(await api.history(s.id)); } catch (e) { toast(e.message); }
  }

  return (
    <div className="screen with-nav">
      <h2 className="section">Students</h2>
      <select className="field glass plain-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.department} · Year {c.year} · {c.section}</option>)}
      </select>
      <label className="field glass"><Search size={20} />
        <input placeholder="Search name or register number" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className="list">
        {shown.map((s) => (
          <button key={s.id} className={"student-card glass " + (s.summary.belowLimit ? "warn" : "")} onClick={() => openStudent(s)}>
            <div className="avatar">{s.fullName.charAt(0)}</div>
            <div className="grow">
              <strong>{s.fullName}</strong>
              <small>{s.registerNumber}</small>
            </div>
            <div className="pcts">
              <span className="chip glass">R {s.summary.regularPercent}%</span>
              <span className="chip glass">P {s.summary.periodPercent}%</span>
            </div>
          </button>
        ))}
      </div>

      {open && (
        <div className="sheet-wrap" onClick={() => setOpen(null)}>
          <div className="sheet glass" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn glass sm close" onClick={() => setOpen(null)}><X size={18} /></button>
            <div className="avatar big">{open.fullName.charAt(0)}</div>
            <h3>{open.fullName}</h3>
            <small>{open.registerNumber}</small>
            {open.parentPhone && <small>Parent: {open.parentPhone}</small>}

            <div className="rings">
              <div className="ring glass"><b>{open.summary.regularPercent}%</b><span>Regular</span>
                <small>{open.summary.regularAttended}/{open.summary.regularTotal}</small></div>
              <div className="ring glass"><b>{open.summary.periodPercent}%</b><span>Period</span>
                <small>{open.summary.periodAttended}/{open.summary.periodTotal}</small></div>
            </div>
            {open.summary.belowLimit && <p className="warn-text">Below 75% — needs attention</p>}

            <h4>Recent regular</h4>
            <div className="dots">
              {history?.regular.map((r, i) => (
                <span key={i} className={"dot glass " + r.status.toLowerCase()} title={`${r.date} ${r.session}`}>{r.status[0]}</span>
              ))}
            </div>
            <h4>Recent periods</h4>
            <div className="dots">
              {history?.period.map((r, i) => (
                <span key={i} className={"dot glass " + r.status.toLowerCase()} title={`${r.date} P${r.period} ${r.subject}`}>{r.status[0]}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### src/screens/Website.jsx — college website inside the app
```jsx
import { ArrowLeft, RotateCw, ExternalLink } from "lucide-react";
import { useState } from "react";

export default function Website({ go, config }) {
  const url = config?.websiteUrl;
  const [key, setKey] = useState(0);
  const back = () => go(localStorage.getItem("sa_token") || sessionStorage.getItem("sa_token") ? "home" : "login");

  return (
    <div className="screen web">
      <header className="topbar glass">
        <button className="icon-btn glass sm" onClick={back}><ArrowLeft size={18} /></button>
        <div className="who"><strong>{config?.collegeName || "College Website"}</strong></div>
        <button className="icon-btn glass sm" onClick={() => setKey(key + 1)}><RotateCw size={18} /></button>
        <a className="icon-btn glass sm" href={url} target="_blank" rel="noreferrer"><ExternalLink size={18} /></a>
      </header>
      {url
        ? <iframe key={key} className="frame glass" src={url} title="College website" />
        : <p className="center">Website link not set.</p>}
      <p className="hint">If the page stays blank, the college site blocks embedding — tap the open-in-browser icon.</p>
    </div>
  );
}
```

## 8. src/styles.css — the glass system
```css
:root {
  --bg-1: #f1f5fd;
  --bg-2: #dce6f8;
  --blue-1: #2f6bff;
  --blue-2: #3b4de8;
  --navy: #0b1033;
  --slate: #5b6b94;
  --link: #0a4bff;
  --glass: rgba(255, 255, 255, 0.55);
  --glass-border: rgba(255, 255, 255, 0.85);
  --shadow: rgba(70, 110, 230, 0.22);
  --od: #bbd0ff;
  --radius: 22px;
}
[data-theme="dark"] {
  --bg-1: #0c1330;
  --bg-2: #16204a;
  --navy: #f2f5ff;
  --slate: #a7b4de;
  --link: #7aa2ff;
  --glass: rgba(255, 255, 255, 0.08);
  --glass-border: rgba(255, 255, 255, 0.18);
  --shadow: rgba(0, 0, 0, 0.4);
  --od: #3a4f99;
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body, #root { margin: 0; min-height: 100%; }
body {
  font-family: "Inter", system-ui, sans-serif;
  color: var(--navy);
  background: linear-gradient(170deg, var(--bg-1), var(--bg-2));
  background-attachment: fixed;
}
button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; }
input, select { font: inherit; color: var(--navy); }

/* ---------- layout ---------- */
.app { position: relative; max-width: 480px; margin: 0 auto; min-height: 100vh; overflow-x: hidden; }
.screen {
  position: relative; z-index: 1; min-height: 100vh;
  padding: max(20px, env(safe-area-inset-top)) 22px 28px;
  display: flex; flex-direction: column; align-items: center; gap: 14px;
}
.screen.with-nav { padding-bottom: 170px; align-items: stretch; }
.screen.center { justify-content: center; }
.stack { width: 100%; display: flex; flex-direction: column; gap: 14px; }
.row { display: flex; align-items: center; }
.between { justify-content: space-between; width: 100%; }
.grow { flex: 1; text-align: left; }

/* ---------- background orbs (like the image) ---------- */
.bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; max-width: 480px; margin: 0 auto; }
.orb { position: absolute; border-radius: 50%; background: linear-gradient(145deg, #e9efff, #bcd0ff); box-shadow: inset 0 0 0 10px rgba(255,255,255,.35), 0 0 60px rgba(90,130,255,.25); }
.o1 { width: 230px; height: 230px; left: -90px; top: -90px; }
.o2 { width: 150px; height: 150px; right: -70px; top: 28%; }
.o3 { width: 180px; height: 180px; left: -80px; bottom: -70px; }
.o4 { width: 230px; height: 230px; right: -90px; bottom: -80px; }

/* ---------- THE glass recipe ---------- */
.glass {
  background: var(--glass);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius);
  box-shadow: 0 10px 30px var(--shadow), inset 0 1px 0 rgba(255,255,255,.9);
  transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
}
button.glass:active, .btn-primary:active { transform: scale(.98); box-shadow: 0 4px 12px var(--shadow); }

/* ---------- typography ---------- */
.title { margin: 6px 0 0; font-size: 36px; font-weight: 800; letter-spacing: -.5px; text-align: center; }
.subtitle { margin: 0; color: var(--slate); font-weight: 500; }
.subtitle.spaced { letter-spacing: .25em; font-size: 15px; margin-bottom: 8px; }
.section { margin: 6px 0 2px; font-size: 22px; font-weight: 700; }
.tagline { margin-top: auto; padding-top: 14px; color: var(--slate); letter-spacing: .3em; font-size: 12px; font-weight: 500; text-align: center; }
small { color: var(--slate); }

/* ---------- logo ---------- */
.logo-card { display: grid; place-items: center; border-radius: 38px; margin-top: 30px; }
.pulse .logo-card { animation: pulse 1.8s ease-in-out infinite; }
@keyframes pulse { 50% { transform: scale(1.06); box-shadow: 0 16px 50px rgba(70,110,230,.4); } }

/* ---------- fields ---------- */
.field {
  width: 100%; height: 62px; padding: 0 20px; display: flex; align-items: center; gap: 14px;
  color: var(--slate); border-radius: 24px;
}
.field input, .plain-select { flex: 1; width: 100%; height: 100%; border: 0; outline: 0; background: transparent; font-size: 16px; font-weight: 500; }
.field input::placeholder { color: var(--slate); }
.field:focus-within { box-shadow: 0 0 0 2px rgba(47,107,255,.45), 0 10px 30px var(--shadow); }
.plain-select option { color: #0b1033; }
.plain { color: var(--slate); display: grid; place-items: center; }
.icon-btn { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 16px; color: var(--navy); }
.icon-btn.sm { width: 40px; height: 40px; border-radius: 14px; }
.top-right { position: absolute; right: 22px; top: 22px; z-index: 3; }
.top-left { position: absolute; left: 22px; top: 22px; z-index: 3; }

/* ---------- checkbox + links ---------- */
.check { display: flex; align-items: center; gap: 12px; font-weight: 500; }
.check input { display: none; }
.check .box { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: transparent; background: var(--glass); border: 1px solid var(--glass-border); }
.check input:checked + .box { background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); color: #fff; box-shadow: 0 6px 14px var(--shadow); }
.link { color: var(--link); font-weight: 700; font-size: 15px; }
.center-link { margin-top: 6px; }

/* ---------- primary button ---------- */
.btn-primary {
  width: 100%; height: 66px; padding: 0 12px 0 28px; display: flex; align-items: center; justify-content: space-between;
  color: #fff; font-size: 22px; font-weight: 700; border-radius: 999px;
  background: linear-gradient(100deg, var(--blue-1), var(--blue-2));
  border: 1px solid rgba(255,255,255,.55);
  box-shadow: 0 14px 34px rgba(47,90,255,.42), inset 0 1px 0 rgba(255,255,255,.5);
}
.btn-primary > span:first-child { flex: 1; text-align: center; padding-left: 40px; }
.btn-primary .arrow { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.25); border: 1px solid rgba(255,255,255,.5); }
.btn-primary.small { width: auto; height: 50px; padding: 0 26px; font-size: 16px; justify-content: center; }
.btn-primary:disabled { opacity: .6; }

/* ---------- divider + tiles ---------- */
.divider { width: 100%; display: flex; align-items: center; gap: 14px; color: var(--slate); font-size: 13px; letter-spacing: .28em; margin-top: 6px; }
.divider::before, .divider::after { content: ""; flex: 1; height: 1px; background: rgba(47,107,255,.35); }
.tiles { display: flex; gap: 22px; justify-content: center; }
.tile { width: 76px; height: 76px; display: grid; place-items: center; border-radius: 24px; color: var(--link); overflow: hidden; }

/* ---------- home ---------- */
.topbar { width: 100%; padding: 12px 14px; display: flex; align-items: center; gap: 12px; }
.topbar .who { flex: 1; display: flex; flex-direction: column; line-height: 1.2; }
.avatar { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 700; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); flex: none; }
.avatar.big { width: 76px; height: 76px; font-size: 30px; }
.menu-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.menu-card { aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; font-weight: 700; color: var(--link); text-align: center; padding: 10px; }
.menu-card span { color: var(--navy); }

/* ---------- bottom nav ---------- */
.bottom-nav { position: fixed; z-index: 5; left: 50%; transform: translateX(-50%); bottom: max(14px, env(safe-area-inset-bottom)); width: min(440px, calc(100% - 28px)); display: flex; justify-content: space-around; padding: 8px; border-radius: 26px; }
.bottom-nav button { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 11px; font-weight: 600; color: var(--slate); padding: 8px 14px; border-radius: 18px; }
.bottom-nav button.active { color: #fff; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); box-shadow: 0 8px 18px var(--shadow); }

/* ---------- mark attendance ---------- */
.controls { display: flex; flex-direction: column; gap: 12px; }
.seg { display: flex; padding: 5px; border-radius: 20px; }
.seg button { flex: 1; height: 42px; border-radius: 16px; font-weight: 600; color: var(--slate); }
.seg button.on { color: #fff; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); box-shadow: 0 6px 14px var(--shadow); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { padding: 9px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; }
.chip.on { color: #fff; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); }
.list { display: flex; flex-direction: column; gap: 12px; margin-top: 6px; }
.student-row { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.student-row .info { display: flex; align-items: center; gap: 12px; }
.student-row .info div { display: flex; flex-direction: column; }
.student-row .no { width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; background: rgba(47,107,255,.12); color: var(--link); font-weight: 700; font-size: 13px; }

/* Present / Absent / OD — ONE horizontal line */
.status-line { display: flex; flex-direction: row; gap: 10px; }
.status-btn { flex: 1; height: 44px; border-radius: 16px; font-weight: 700; font-size: 14px; color: var(--slate); }
.status-btn.present.on { color: #fff; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); box-shadow: 0 8px 18px rgba(47,90,255,.4); }
.status-btn.absent.on { color: var(--navy); background: rgba(255,255,255,.95); border: 2px solid var(--blue-1); }
.status-btn.absent.on::before { content: "● "; color: var(--blue-1); }
.status-btn.od.on { color: var(--navy); background: var(--od); border-color: var(--blue-1); }
.status-btn:disabled { cursor: default; }

.save-bar { position: fixed; z-index: 4; left: 50%; transform: translateX(-50%); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 76px); width: min(440px, calc(100% - 28px)); display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-radius: 24px; }
.counts { display: flex; gap: 12px; font-weight: 700; font-size: 14px; color: var(--link); }

/* ---------- students ---------- */
.student-card { padding: 14px; display: flex; align-items: center; gap: 12px; text-align: left; }
.student-card strong, .student-card small { display: block; }
.student-card.warn { border: 2px solid var(--blue-1); }
.pcts { display: flex; flex-direction: column; gap: 4px; }
.pcts .chip { padding: 4px 10px; font-size: 12px; }
.sheet-wrap { position: fixed; inset: 0; z-index: 20; background: rgba(11,16,51,.3); display: flex; align-items: flex-end; justify-content: center; }
.sheet { position: relative; width: min(480px, 100%); max-height: 85vh; overflow: auto; padding: 24px; border-radius: 32px 32px 0 0; display: flex; flex-direction: column; align-items: center; gap: 6px; background: rgba(255,255,255,.78); }
[data-theme="dark"] .sheet { background: rgba(22,32,74,.85); }
.sheet .close { position: absolute; right: 16px; top: 16px; }
.rings { display: flex; gap: 14px; margin: 12px 0; }
.ring { width: 140px; padding: 14px; display: flex; flex-direction: column; align-items: center; }
.ring b { font-size: 26px; color: var(--link); }
.warn-text { color: var(--blue-2); font-weight: 700; margin: 0; }
.dots { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.dot { width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; font-size: 12px; font-weight: 700; }
.dot.present { color: #fff; background: linear-gradient(135deg, var(--blue-1), var(--blue-2)); }
.dot.od { background: var(--od); }

/* ---------- website ---------- */
.screen.web { padding-bottom: 20px; }
.frame { width: 100%; flex: 1; min-height: 70vh; border: 0; overflow: hidden; background: #fff; }
.hint { font-size: 12px; color: var(--slate); text-align: center; margin: 0; }

/* ---------- loading ---------- */
.loading .title { margin-top: 24px; }
.progress { width: 220px; height: 10px; margin-top: 26px; padding: 0; overflow: hidden; border-radius: 999px; }
.progress span { display: block; height: 100%; width: 0; border-radius: 999px; background: linear-gradient(90deg, var(--blue-1), var(--blue-2)); animation: load 2s ease forwards; }
@keyframes load { to { width: 100%; } }

/* ---------- toast ---------- */
.toast { position: fixed; z-index: 50; top: 18px; left: 50%; transform: translateX(-50%); padding: 12px 22px; font-weight: 600; max-width: 90%; text-align: center; }
```

## 9. Run
```bash
npm run dev        # http://localhost:5173
```
Backend must allow this origin (already in `Cors:Origins`).
