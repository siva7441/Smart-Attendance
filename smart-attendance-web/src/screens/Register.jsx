import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { api, saveSession } from "../config/api";

export default function Register({ go, onAuth, toast, config }) {
  const [f, setF] = useState({ fullName: "", employeeId: "", department: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (Object.values(f).some((v) => !v.trim())) return toast("Fill all the fields");
    if (f.password.length < 8) return toast("Password needs at least 8 characters");
    if (f.password !== f.confirm) return toast("Passwords do not match");
    setBusy(true);
    try {
      const auth = await api.register(f);
      saveSession(auth, true);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    finally { setBusy(false); }
  }

  async function google(cred) {
    if (!cred?.credential) return toast("Google sign-in failed");
    setGoogleBusy(true);
    try {
      const auth = await api.google(cred.credential);
      saveSession(auth, true);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    finally { setGoogleBusy(false); }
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
        <label className="field glass"><input type="email" placeholder="Email (any email for demo)" value={f.email} onChange={set("email")} /></label>
        <label className="field glass"><input type="password" placeholder="Password" value={f.password} onChange={set("password")} /></label>
        <label className="field glass"><input type="password" placeholder="Confirm Password" value={f.confirm} onChange={set("confirm")} /></label>
        <button className="btn-primary" disabled={busy}>
          <span>{busy ? "Creating…" : "Create Account"}</span>
          <span className="arrow"><ArrowRight size={20} /></span>
        </button>
      </form>

      <div className="divider"><span>OR SIGN UP WITH</span></div>

      {/* Prominent Google Sign-Up Button */}
      {config?.googleClientId ? (
        <div className="btn-google glass" style={googleBusy ? { pointerEvents: "none", opacity: 0.6 } : undefined}>
          <GoogleLogin
            onSuccess={google}
            onError={() => toast("Google sign-in failed")}
            type="standard"
            theme="filled_blue"
            size="large"
            logo_alignment="left"
            text="signup_with"
            useOneTap={false}
          />
        </div>
      ) : <p className="subtitle">Google sign-up is unavailable. Use email and password.</p>}

      {config?.googleClientId && (
        <p className="subtitle spaced" style={{marginTop: "8px", fontSize: "13px"}}>
          {googleBusy ? "Creating account with Google…" : "Google sign-up creates your account automatically"}
        </p>
      )}

      <button className="link center-link" onClick={() => go("login")}>Already have an account? Login</button>
    </div>
  );
}