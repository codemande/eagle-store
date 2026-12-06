import { AlertCircle, RotateCw } from "lucide-react";

// Shared loading / error blocks for the admin pages.
export function LoadingRows({ rows = 5, label = "Loading..." }) {
  return (
    <div className="adm-skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="adm-skeleton-row">
          <span className="adm-skel adm-skel--thumb" />
          <span className="adm-skel adm-skel--line" />
          <span className="adm-skel adm-skel--short" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="adm-state adm-state--error" role="alert">
      <AlertCircle size={28} aria-hidden="true" />
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
