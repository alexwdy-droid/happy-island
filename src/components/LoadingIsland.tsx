export function LoadingIsland() {
  return (
    <div className="island-loading" role="status" aria-live="polite">
      <div className="island-loading-spinner" aria-hidden="true">🏝️</div>
      <p>正在登岛中，马上就好...</p>
    </div>
  );
}
