import { demoApi } from "./demoApi";

const configuredApiUrl = import.meta.env.VITE_API_URL || "";
const apiBaseUrl = (configuredApiUrl || (import.meta.env.DEV ? "http://localhost:5080" : ""))
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

let demoActive = false;
export const isDemoMode = () => demoActive;

export const getToken = () =>
  localStorage.getItem("sa_token") || sessionStorage.getItem("sa_token");

export const getUser = () => {
  const raw = localStorage.getItem("sa_user") || sessionStorage.getItem("sa_user");
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    clearSession();
    return null;
  }
};

export function saveSession(auth, remember) {
  const store = remember ? localStorage : sessionStorage;
  store.setItem("sa_token", auth.token);
  store.setItem("sa_user", JSON.stringify({ fullName: auth.fullName, email: auth.email }));
}

export function clearSession() {
  ["sa_token", "sa_user"].forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
}

async function request(path, options = {}) {
  const { timeoutMs = 15000, ...fetchOptions } = options;

  if (!apiBaseUrl && !import.meta.env.DEV) {
    throw new Error("The backend URL is not configured. Set VITE_API_URL in the deployment settings.");
  }

  const token = getToken();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(`${apiBaseUrl}/api${path}`, {
      ...fetchOptions,
      signal: fetchOptions.signal || controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`Timed out connecting to the API at ${apiBaseUrl || "this origin"}.`);
    }
    const reason = error instanceof Error ? error.message : "Network request failed.";
    throw new Error(`Unable to connect to the API at ${apiBaseUrl || "this origin"}. ${reason}`);
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401 && token) {
    clearSession();
    window.location.reload();
    throw new Error("Session expired. Please sign in again.");
  }

  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) throw new Error(data?.message || `Request failed (${res.status})`);
  if (data === null) throw new Error("The server returned an invalid response.");
  return data;
}

const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  config: async (options) => {
    if (!apiBaseUrl && !import.meta.env.DEV) {
      demoActive = true;
      return demoApi.config();
    }
    try {
      const cfg = await request("/config/public", options);
      demoActive = false;
      return cfg;
    } catch {
      demoActive = true;
      return demoApi.config();
    }
  },
  login: (identifier, password) =>
    demoActive ? demoApi.login(identifier, password) : post("/auth/login", { identifier, password }),
  register: (body) =>
    demoActive ? demoApi.register(body) : post("/auth/register", body),
  google: (idToken) =>
    demoActive ? demoApi.google(idToken) : post("/auth/google", { idToken }),
  classes: () =>
    demoActive ? demoApi.classes() : request("/classes"),
  students: (classId) =>
    demoActive ? demoApi.students(classId) : request(`/classes/${classId}/students`),
  history: (studentId) =>
    demoActive ? demoApi.history(studentId) : request(`/classes/student/${studentId}/history`),
  getRegular: (classId, date, session) =>
    demoActive
      ? demoApi.getRegular(classId, date, session)
      : request(`/attendance/regular?classId=${classId}&date=${date}&session=${session}`),
  saveRegular: (body) =>
    demoActive ? demoApi.saveRegular(body) : post("/attendance/regular", body),
  getPeriod: (classId, date, period) =>
    demoActive
      ? demoApi.getPeriod(classId, date, period)
      : request(`/attendance/period?classId=${classId}&date=${date}&period=${period}`),
  savePeriod: (body) =>
    demoActive ? demoApi.savePeriod(body) : post("/attendance/period", body),
};
