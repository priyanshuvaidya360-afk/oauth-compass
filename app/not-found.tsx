import { FileQuestion, Sparkles } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card empty" style={{ marginTop: 24 }}>
      <span className="ic"><FileQuestion size={18} /></span>
      <h1 style={{ fontSize: 18 }}>No guide at this link</h1>
      <p className="t2 sm">It may not exist yet. The research agent can write one from the official docs in 1–3 minutes.</p>
      <div className="row" style={{ marginTop: 8 }}>
        <Link className="btn acc" href="/generate"><Sparkles size={14} /> Research an app</Link>
        <Link className="btn" href="/">Back to the library</Link>
      </div>
    </div>
  );
}
