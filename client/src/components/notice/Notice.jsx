import { X } from "lucide-react";
import "./Notice.css";

// Green bar across the top of the page, e.g. "User logged out successfully".
// Rendered once by AuthProvider, above every page, so it survives the page
// change that happens straight after logging out.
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
