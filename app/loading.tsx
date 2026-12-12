export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading page">
      <div className="sk sk-line" style={{ width: 110, height: 10 }} />
      <div className="sk sk-line" style={{ width: 260, height: 26, marginTop: 12 }} />
      <div className="sk sk-line" style={{ width: 380, maxWidth: "80%", marginTop: 12 }} />
      <div className="sk-grid">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div className="sk sk-card" key={i} />
        ))}
      </div>
    </div>
  );
}
