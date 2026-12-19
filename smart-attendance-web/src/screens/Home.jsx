import { ClipboardCheck, Users, Eye, Globe, Moon, Sun, LogOut } from "lucide-react";

export default function Home({ go, user, dark, toggleDark, logout }) {
  const cards = [
    { id: "mark", label: "Mark Attendance", icon: ClipboardCheck },
    { id: "students", label: "Students", icon: Users },
    { id: "view", label: "Attendance View", icon: Eye },
    { id: "website", label: "College Website", icon: Globe },
  ];
  const initial = (user?.fullName || "F").charAt(0).toUpperCase();

  return (
    <div className="screen with-nav">
      <header className="topbar glass">
        <div className="avatar">{initial}</div>
        <div className="who">
          <small>Welcome</small>
          <strong>{user?.fullName}</strong>
        </div>
        <button className="icon-btn glass sm" onClick={toggleDark}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <button className="icon-btn glass sm" onClick={logout} aria-label="Logout"><LogOut size={18} /></button>
      </header>

      <h2 className="section">What would you like to do?</h2>
      <div className="menu-grid">
        {cards.map(({ id, label, icon: Icon }) => (
          <button key={id} className="menu-card glass" onClick={() => go(id)}>
            <Icon size={34} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}