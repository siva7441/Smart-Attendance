const DEMO_KEY = "sa_demo_state_v1";

const DEFAULT_CLASSES = [
  { id: 1, department: "AI & DS", year: 2, section: "A" },
];

const DEFAULT_STUDENTS = [
  { id: 1, classSectionId: 1, registerNumber: "25ad055", fullName: "Siva", parentPhone: "" },
  { id: 2, classSectionId: 1, registerNumber: "25ad056", fullName: "santa", parentPhone: "" },
  { id: 3, classSectionId: 1, registerNumber: "25ad057", fullName: "kavin", parentPhone: "" },
  { id: 4, classSectionId: 1, registerNumber: "25ad058", fullName: "Jeya", parentPhone: "" },
  { id: 5, classSectionId: 1, registerNumber: "25ad059", fullName: "logesh", parentPhone: "" },
];

const DEFAULT_FACULTIES = [
  {
    id: 1,
    fullName: "Demo Faculty",
    employeeId: "FAC001",
    department: "AI & DS",
    email: "demo@college.ac.in",
    password: "demo1234",
  },
];

function createInitialState() {
  const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");
  return {
    faculties: DEFAULT_FACULTIES,
    regular: [
      { studentId: 1, date: yesterday, session: "Morning", status: "Present" },
      { studentId: 2, date: yesterday, session: "Morning", status: "Present" },
      { studentId: 3, date: yesterday, session: "Morning", status: "Absent" },
      { studentId: 4, date: yesterday, session: "Morning", status: "Present" },
      { studentId: 5, date: yesterday, session: "Morning", status: "OD" },
    ],
    period: [
      { studentId: 1, date: yesterday, period: 1, subject: "Data Structures", status: "Present" },
      { studentId: 2, date: yesterday, period: 1, subject: "Data Structures", status: "Present" },
      { studentId: 3, date: yesterday, period: 1, subject: "Data Structures", status: "Absent" },
      { studentId: 4, date: yesterday, period: 1, subject: "Data Structures", status: "Present" },
      { studentId: 5, date: yesterday, period: 1, subject: "Data Structures", status: "Present" },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (!raw) {
      const initial = createInitialState();
      localStorage.setItem(DEMO_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return createInitialState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function pct(attended, total) {
  return total === 0 ? 100 : Math.round((attended * 10000) / total) / 100;
}

function summarizeStudent(studentId, state) {
  const reg = state.regular.filter((r) => r.studentId === studentId);
  const per = state.period.filter((p) => p.studentId === studentId);
  const regAttended = reg.filter((r) => r.status !== "Absent").length;
  const perAttended = per.filter((p) => p.status !== "Absent").length;
  const regularPercent = pct(regAttended, reg.length);
  const periodPercent = pct(perAttended, per.length);
  const belowLimit =
    (reg.length > 0 && regularPercent < 75) ||
    (per.length > 0 && periodPercent < 75);

  return {
    studentId,
    regularTotal: reg.length,
    regularAttended: regAttended,
    regularPercent,
    periodTotal: per.length,
    periodAttended: perAttended,
    periodPercent,
    belowLimit,
  };
}

export const demoApi = {
  config: async () => ({
    collegeName: "Smart Attendance (Demo)",
    websiteUrl: "https://smart-attendance-beryl.vercel.app",
    emailDomain: "college.ac.in",
    googleClientId: "",
    demoMode: true,
  }),

  login: async (identifier, password) => {
    const state = loadState();
    const id = identifier.trim();
    const email = id.toLowerCase();
    const faculty = state.faculties.find(
      (f) => f.email.toLowerCase() === email || f.employeeId.toLowerCase() === email
    );

    if (!faculty || faculty.password !== password) {
      throw new Error("Invalid credentials. Try demo@college.ac.in / demo1234 or Create Account.");
    }

    return {
      token: `demo-token-${faculty.id}`,
      fullName: faculty.fullName,
      email: faculty.email,
    };
  },

  register: async (body) => {
    const state = loadState();
    const email = body.email.trim().toLowerCase();
    const employeeId = body.employeeId.trim();

    if (body.password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }
    if (state.faculties.some((f) => f.email.toLowerCase() === email || f.employeeId === employeeId)) {
      throw new Error("Account already exists.");
    }

    const faculty = {
      id: state.faculties.length + 1,
      fullName: body.fullName.trim(),
      employeeId,
      department: body.department.trim(),
      email,
      password: body.password,
    };
    state.faculties.push(faculty);
    saveState(state);

    return {
      token: `demo-token-${faculty.id}`,
      fullName: faculty.fullName,
      email: faculty.email,
    };
  },

  google: async () => {
    throw new Error("Google sign-in requires the live backend. Use demo@college.ac.in / demo1234.");
  },

  classes: async () => DEFAULT_CLASSES,

  students: async (classId) => {
    const state = loadState();
    const cid = Number(classId);
    return DEFAULT_STUDENTS.filter((s) => s.classSectionId === cid).map((s) => ({
      id: s.id,
      registerNumber: s.registerNumber,
      fullName: s.fullName,
      parentPhone: s.parentPhone,
      summary: summarizeStudent(s.id, state),
    }));
  },

  history: async (studentId) => {
    const state = loadState();
    const sid = Number(studentId);
    const regular = state.regular
      .filter((r) => r.studentId === sid)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20)
      .map((r) => ({ date: r.date, session: r.session, status: r.status }));
    const period = state.period
      .filter((p) => p.studentId === sid)
      .sort((a, b) => b.date.localeCompare(a.date) || a.period - b.period)
      .slice(0, 40)
      .map((p) => ({ date: p.date, period: p.period, subject: p.subject, status: p.status }));
    return { regular, period };
  },

  getRegular: async (classId, date, session) => {
    const state = loadState();
    const cid = Number(classId);
    const classStudentIds = new Set(
      DEFAULT_STUDENTS.filter((s) => s.classSectionId === cid).map((s) => s.id)
    );
    return state.regular
      .filter((r) => classStudentIds.has(r.studentId) && r.date === date && r.session === session)
      .map((r) => ({ studentId: r.studentId, status: r.status }));
  },

  saveRegular: async (body) => {
    const state = loadState();
    for (const item of body.items) {
      const idx = state.regular.findIndex(
        (r) => r.studentId === item.studentId && r.date === body.date && r.session === body.session
      );
      if (idx >= 0) {
        state.regular[idx].status = item.status;
      } else {
        state.regular.push({
          studentId: item.studentId,
          date: body.date,
          session: body.session,
          status: item.status,
        });
      }
    }
    saveState(state);
    return { saved: body.items.length };
  },

  getPeriod: async (classId, date, period) => {
    const state = loadState();
    const cid = Number(classId);
    const pNum = Number(period);
    const classStudentIds = new Set(
      DEFAULT_STUDENTS.filter((s) => s.classSectionId === cid).map((s) => s.id)
    );
    return state.period
      .filter((p) => classStudentIds.has(p.studentId) && p.date === date && p.period === pNum)
      .map((p) => ({ studentId: p.studentId, status: p.status }));
  },

  savePeriod: async (body) => {
    const state = loadState();
    const pNum = Number(body.period);
    for (const item of body.items) {
      const idx = state.period.findIndex(
        (p) => p.studentId === item.studentId && p.date === body.date && p.period === pNum
      );
      if (idx >= 0) {
        state.period[idx].status = item.status;
        state.period[idx].subject = body.subject.trim();
      } else {
        state.period.push({
          studentId: item.studentId,
          date: body.date,
          period: pNum,
          subject: body.subject.trim(),
          status: item.status,
        });
      }
    }
    saveState(state);
    return { saved: body.items.length };
  },
};
