// API base URL - use relative path for Vercel (proxied via vercel.json rewrites)
// or full URL from env for local development
const API = import.meta.env.VITE_API_URL || "";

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
  const url = API ? `${API}${path}` : path; // Relative path when no API URL set
  const res = await fetch(url, {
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