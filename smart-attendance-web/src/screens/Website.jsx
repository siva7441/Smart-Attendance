import { ArrowLeft, RotateCw, ExternalLink } from "lucide-react";
import { useState } from "react";

export default function Website({ go, config }) {
  const url = config?.websiteUrl;
  const [key, setKey] = useState(0);
  const back = () => go(localStorage.getItem("sa_token") || sessionStorage.getItem("sa_token") ? "home" : "login");

  return (
    <div className="screen web">
      <header className="topbar glass">
        <button className="icon-btn glass sm" onClick={back}><ArrowLeft size={18} /></button>
        <div className="who"><strong>{config?.collegeName || "College Website"}</strong></div>
        <button className="icon-btn glass sm" onClick={() => setKey(key + 1)}><RotateCw size={18} /></button>
        <a className="icon-btn glass sm" href={url} target="_blank" rel="noreferrer"><ExternalLink size={18} /></a>
      </header>
      {url
        ? <iframe key={key} className="frame glass" src={url} title="College website" />
        : <p className="center">Website link not set.</p>}
      <p className="hint">If the page stays blank, the college site blocks embedding — tap the open-in-browser icon.</p>
    </div>
  );
}