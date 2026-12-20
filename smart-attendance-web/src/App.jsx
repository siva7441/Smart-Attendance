import { useEffect, useState } from "react";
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
  const [user, setUser] = useState(getUser());
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => {
    let backendAvailable = false;
    const timer = setTimeout(() => {
      setScreen(getToken() && backendAvailable ? "home" : "login");
    }, 3000);

    api.config()
      .then((serverConfig) => {
        backendAvailable = true;
        const serverGoogleClientId = serverConfig.googleClientId || "";
        setConfig({
          ...serverConfig,
          googleClientId:
            import.meta.env.VITE_GOOGLE_CLIENT_ID ||
            (serverGoogleClientId.startsWith("YOUR_") ? "" : serverGoogleClientId),
        });
      })
      .catch((error) => {
        setConfig({
          googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
          websiteUrl: "",
          collegeName: "",
        });
        const detail = error instanceof Error ? error.message : "Check the backend URL and try again.";
        setToast(`Backend unavailable: ${detail}`);
        setScreen("login");
      });

    return () => clearTimeout(timer);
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

  return config?.googleClientId
    ? <GoogleOAuthProvider clientId={config.googleClientId}>{body}</GoogleOAuthProvider>
    : body;
}