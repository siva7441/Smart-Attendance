import Logo from "../components/Logo";

export default function LoadingScreen() {
  return (
    <div className="screen center loading">
      <div className="pulse"><Logo size={140} /></div>
      <h1 className="title">Smart Attendance</h1>
      <p className="subtitle">MARK · TRACK · SIMPLIFY</p>
      <div className="progress glass"><span /></div>
    </div>
  );
}