export function GameSkeleton({ label = "Loading game" }: { label?: string }) {
  return (
    <div className="game-layout" role="status" aria-busy="true" aria-label={label}>
      <div className="game-col">
        <div className="game-head">
          <div className="row gap-8">
            <span className="sk sk-chip" />
            <span className="sk sk-chip" />
            <span className="sk sk-chip" />
          </div>
          <div className="row gap-8">
            <span className="sk sk-chip" />
            <span className="sk sk-chip" />
          </div>
        </div>
        <div className="game-board-area">
          <div className="sk sk-player" />
          <div className="sk sk-board" />
          <div className="sk sk-player" />
        </div>
      </div>
      <div className="right-panel">
        <div className="sk sk-panel" style={{ height: 148 }} />
        <div className="sk sk-panel" style={{ height: 236 }} />
        <div className="sk sk-panel" style={{ height: 128 }} />
      </div>
    </div>
  );
}
