import { useCallback, useRef, useState } from "react";

export const TOAST_TYPES = ["success", "error", "warning", "info"];
const MAX_VISIBLE = 3;
const DURATION = { success: 5000, info: 5000, warning: 6500, error: 7000 };

// showNotice(message) still works; the second argument can be a type
// ("success" | "error" | "warning" | "info") or { type, title, action, duration }.
// action is { label, to } for a link or { label, onClick } for a button.
function normalize(message, options) {
  const opts = typeof options === "string" ? { type: options } : options || {};
  const type = TOAST_TYPES.includes(opts.type) ? opts.type : "info";
  return {
    type,
    title: opts.title || "",
    message: message == null ? "" : String(message),
    action: opts.action || null,
    duration: opts.duration ?? DURATION[type],
  };
}

export function useToastQueue() {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
  }, []);

  const remove = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((message, options) => {
    const toast = normalize(message, options);
    if (!toast.message && !toast.title) return null;
    const id = ++nextId.current;

    setToasts((list) => {
      // Same toast again (e.g. double click): replace it so the timer restarts.
      const rest = list.filter(
        (t) => t.leaving || t.type !== toast.type || t.title !== toast.title || t.message !== toast.message
      );
      const next = [{ ...toast, id, leaving: false }, ...rest];
      let active = 0;
      return next.map((t) => {
        if (t.leaving) return t;
        active += 1;
        return active > MAX_VISIBLE ? { ...t, leaving: true } : t;
      });
    });
    return id;
  }, []);

  const clear = useCallback(() => {
    setToasts((list) => list.map((t) => ({ ...t, leaving: true })));
  }, []);

  return { toasts, show, dismiss, remove, clear };
}
