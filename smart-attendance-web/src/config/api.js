const configuredApiUrl = import.meta.env.VITE_API_URL || "";
const apiBaseUrl = (configuredApiUrl || (import.meta.env.DEV ? "http://localhost:5080" : ""))
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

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
  config: (options) => request("/config/public", options),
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
