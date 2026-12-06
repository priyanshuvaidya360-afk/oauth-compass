// Shown instantly while a guide loads: a skeleton of the guide layout.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading guide" style={{ display: "grid", gap: 16 }}>
      <div className="row" style={{ gap: 16 }}>
        <div className="sk" style={{ width: 48, height: 48, borderRadius: 12 }} />
        <div style={{ display: "grid", gap: 8 }}>
          <div className="sk" style={{ width: 180, height: 24 }} />
          <div className="sk" style={{ width: 320, height: 14 }} />
        </div>
      </div>
      <div className="sk" style={{ height: 132, borderRadius: 12 }} />
      <div className="sk" style={{ height: 44 }} />
      <div className="sk" style={{ height: 260, borderRadius: 10 }} />
    </div>
  );
}
