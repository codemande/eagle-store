import { useEffect, useRef } from "react";
import ToastCard from "./ToastCard";
import "./Toast.css";

const EXIT_FALLBACK_MS = 400;

function ToastItem({ toast, onDismiss, onRemove }) {
  const { id, type, title, message, action, duration, leaving } = toast;

  // Fallback in case the exit animation never fires (e.g. hidden tab).
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => onRemove(id), EXIT_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [leaving, id, onRemove]);

  function handleAnimationEnd(event) {
    if (event.target !== event.currentTarget) return;
    if (leaving) onRemove(id);
  }

  return (
    <li
      data-toast-id={id}
      className={`es-toast-item${leaving ? " is-leaving" : ""}`}
      onAnimationEnd={handleAnimationEnd}
      role={type === "error" ? "alert" : "status"}
      aria-atomic="true"
    >
      <ToastCard
        type={type}
        title={title}
        message={message}
        action={action}
        onClose={() => onDismiss(id)}
        onAction={() => onDismiss(id)}
      >
        {duration > 0 && !leaving && (
          <span
            className="es-toast-progress"
            style={{ animationDuration: `${duration}ms` }}
            onAnimationEnd={() => onDismiss(id)}
            aria-hidden="true"
          />
        )}
      </ToastCard>
    </li>
  );
}

// The timer is the progress bar's CSS animation, so hovering or focusing
// the stack pauses it without any extra timer bookkeeping.
function Toaster({ toasts, onDismiss, onRemove }) {
  const regionRef = useRef(null);

  // Alt+T moves focus to the newest notification so keyboard users can reach it.
  useEffect(() => {
    function onKey(event) {
      if (!event.altKey || event.code !== "KeyT") return;
      const first = regionRef.current?.querySelector(".es-toast-item:not(.is-leaving) .es-toast-close");
      if (!first) return;
      event.preventDefault();
      first.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function handleKeyDown(event) {
    if (event.key !== "Escape") return;
    const id = Number(event.target.closest?.(".es-toast-item")?.dataset.toastId);
    if (!id) return;
    event.stopPropagation();
    onDismiss(id);
  }

  return (
    <section ref={regionRef} className="es-toaster" aria-label="Notifications (Alt+T)" onKeyDown={handleKeyDown}>
      <ol className="es-toaster-list">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} onRemove={onRemove} />
        ))}
      </ol>
    </section>
  );
}

export default Toaster;
