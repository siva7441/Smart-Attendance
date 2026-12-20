import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { api } from "../config/api";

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