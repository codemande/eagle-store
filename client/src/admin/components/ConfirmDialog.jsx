import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";

// "Are you sure?" pop-up. Escape or a click outside cancels (unless busy).
function ConfirmDialog({ open, title, message, confirmLabel = "Delete", cancelLabel = "Cancel", busy = false, tone = "danger", onConfirm, onCancel }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="adm-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="adm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="adm-dialog-title" aria-describedby="adm-dialog-msg">
        <div className={`adm-dialog-icon adm-dialog-icon--${tone}`}>
          <AlertTriangle size={22} aria-hidden="true" />
        </div>
        <h2 id="adm-dialog-title">{title}</h2>
        <p id="adm-dialog-msg">{message}</p>
        <div className="adm-dialog-actions">
          <button ref={cancelRef} type="button" className="adm-btn adm-btn--ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button type="button" className={`adm-btn adm-btn--${tone}`} onClick={onConfirm} disabled={busy}>
            {busy && <span className="adm-spinner adm-spinner--sm" aria-hidden="true" />}
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
