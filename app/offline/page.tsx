export const metadata = { title: "Offline — ApexChess" };

export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "56vh",
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        padding: "40px 20px",
      }}
    >
      <div style={{ maxWidth: 420 }}>
        <div className="eyebrow">No connection</div>
        <h1 className="page-title">You are offline</h1>
        <p className="page-sub">
          ApexChess needs a connection for games, ratings and puzzles. Check your network, then try
          again.
        </p>
        <a className="btn btn-primary" href="/" style={{ marginTop: 18 }}>
          Try again
        </a>
      </div>
    </main>
  );
}
