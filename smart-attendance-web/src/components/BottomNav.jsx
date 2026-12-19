import { Home, ClipboardCheck, Users, Eye } from "lucide-react";

const items = [
  { id: "home", label: "Home", icon: Home },
  { id: "mark", label: "Mark", icon: ClipboardCheck },
  { id: "view", label: "View", icon: Eye },
  { id: "students", label: "Students", icon: Users },
];

export default function BottomNav({ screen, go }) {
  return (
    <nav className="bottom-nav glass">
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} className={screen === id ? "active" : ""} onClick={() => go(id)}>
          <Icon size={20} /><span>{label}</span>
        </button>
      ))}
    </nav>
  );
}