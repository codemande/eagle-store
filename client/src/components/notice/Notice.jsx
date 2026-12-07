import { X } from "lucide-react";
import "./Notice.css";

// Rendered by AuthProvider so it survives navigation (e.g. after logout).
function Notice({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="site-notice" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="site-notice-close" aria-label="Dismiss" onClick={onClose}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default Notice;
