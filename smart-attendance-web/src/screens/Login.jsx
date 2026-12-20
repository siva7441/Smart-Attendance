import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { User, Lock, Eye, EyeOff, ArrowRight, Moon, Sun, Globe, UserPlus, Check } from "lucide-react";
import Logo from "../components/Logo";
import { api, saveSession } from "../config/api";

export default function Login({ go, onAuth, toast, config, dark, toggleDark }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!id.trim() || !pw) return toast("Enter your email and password");
    setBusy(true);
    try {
      const auth = await api.login(id, pw);
      saveSession(auth, remember);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    finally { setBusy(false); }
  }

  async function google(cred) {
    if (!cred?.credential) return toast("Google sign-in failed");
    setGoogleBusy(true);
    try {
      const auth = await api.google(cred.credential);
      saveSession(auth, remember);
      onAuth(auth);
    } catch (err) { toast(err.message); }
    finally { setGoogleBusy(false); }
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

      {/* Prominent Google Sign-In / Sign-Up Button */}
      {config?.googleClientId ? (
        <div className="btn-google glass" style={googleBusy ? { pointerEvents: "none", opacity: 0.6 } : undefined}>
          <GoogleLogin
            onSuccess={google}
            onError={() => toast("Google sign-in failed")}
            type="standard"
            theme="filled_blue"
            size="large"
            logo_alignment="left"
            text="signin_with"
            useOneTap={false}
          />
        </div>
      ) : (
        <p className="subtitle" style={{ textAlign: "center" }}>
          {config?.demoMode
            ? "Demo login: demo@college.ac.in / demo1234"
            : "Google sign-in is unavailable. Use email and password."}
        </p>
      )}

      {config?.googleClientId && (
        <p className="subtitle spaced" style={{marginTop: "8px", fontSize: "13px"}}>
          {googleBusy ? "Signing in with Google…" : "New faculty? Google sign-in creates your account automatically"}
        </p>
      )}

      <div className="tiles">
        <button className="tile glass" title="College Website" onClick={() => go("website")}>
          <Globe size={28} />
        </button>
        <button className="tile glass" title="Create Account Manually" onClick={() => go("register")}>
          <UserPlus size={28} />
        </button>
      </div>

      <p className="tagline">MARK • TRACK • SIMPLIFY</p>
    </div>
  );
}