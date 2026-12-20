import { useEffect, useRef, useState } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { api, getToken, getUser, clearSession } from "./config/api";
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
  const [googleScriptFailed, setGoogleScriptFailed] = useState(false);
  const [user, setUser] = useState(getUser());
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef(null);

  const showToast = (m, duration = 3000) => {
    setToast(m);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), duration);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => {
    let cancelled = false;
    let settled = false;
    let minDelayDone = false;
    let nextScreen = null;
    let pendingNotice = "";

    const finishSplash = () => {
      if (cancelled || settled || !nextScreen) return;
      settled = true;
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      setScreen(nextScreen);
      if (pendingNotice) {
        showToast(pendingNotice, 4500);
      }
    };

    const minTimer = setTimeout(() => {
      minDelayDone = true;
      finishSplash();
    }, 1200);

    const maxTimer = setTimeout(() => {
      if (cancelled || settled) return;
      if (!nextScreen) {
        setConfig((prev) => prev || {
          googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
          websiteUrl: "",
          collegeName: "",
        });
        nextScreen = "login";
        pendingNotice = "Backend is unavailable. You can still open the login page; sign-in needs the backend.";
      }
      finishSplash();
    }, 3000);

    api.config({ timeoutMs: 2800 })
      .then((serverConfig) => {
        if (cancelled || settled) return;
        const serverGoogleClientId = serverConfig.googleClientId || "";
        setConfig({
          ...serverConfig,
          googleClientId:
            import.meta.env.VITE_GOOGLE_CLIENT_ID ||
            (serverGoogleClientId.startsWith("YOUR_") ? "" : serverGoogleClientId),
        });
        const token = getToken();
        if (serverConfig.demoMode) {
          const validDemoSession = token?.startsWith("demo-token-") && getUser();
          if (token && !validDemoSession) clearSession();
          nextScreen = validDemoSession ? "home" : "login";
          if (!validDemoSession) {
            pendingNotice = "Demo mode active: sign in with demo@college.ac.in / demo1234 or Create Account.";
          }
        } else {
          nextScreen = token && getUser() ? "home" : "login";
        }
        if (minDelayDone) finishSplash();
      })
      .catch(() => {
        if (cancelled || settled) return;
        setConfig({
          googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
          websiteUrl: "",
          collegeName: "",
        });
        nextScreen = "login";
        pendingNotice = "Backend is unavailable. You can still open the login page; sign-in needs the backend.";
        if (minDelayDone) finishSplash();
      });

    return () => {
      cancelled = true;
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const onAuth = (auth) => { setUser({ fullName: auth.fullName, email: auth.email }); setScreen("home"); };
  const logout = () => { clearSession(); setUser(null); setScreen("login"); };
  const effectiveConfig = googleScriptFailed && config ? { ...config, googleClientId: "" } : config;
  const common = { go: setScreen, toast: showToast, config: effectiveConfig };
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

  return effectiveConfig?.googleClientId
    ? (
      <GoogleOAuthProvider
        clientId={effectiveConfig.googleClientId}
        onScriptLoadError={() => setGoogleScriptFailed(true)}
      >
        {body}
      </GoogleOAuthProvider>
    )
    : body;
}