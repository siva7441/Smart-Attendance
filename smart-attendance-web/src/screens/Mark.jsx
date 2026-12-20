import { useEffect, useMemo, useState } from "react";
import { api } from "../config/api";

const today = () => new Date().toLocaleDateString("en-CA");
const STATUSES = ["Present", "Absent", "OD"];

export default function Mark({ toast, readOnly = false }) {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState("regular");
  const [session, setSession] = useState("Morning");
  const [period, setPeriod] = useState(1);
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.classes().then((c) => { setClasses(c); if (c[0]) setClassId(String(c[0].id)); }).catch((e) => toast(e.message));
  }, []);

  useEffect(() => {
    if (!classId) return;
    api.students(classId).then(setStudents).catch((e) => toast(e.message));
  }, [classId]);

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