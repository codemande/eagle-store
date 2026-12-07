import { useEffect, useRef, useState } from "react";
import { onLoadingChange } from "../../services/loadingBus";

// Only appears after 150 ms so fast requests don't flicker.
function TopProgress() {
  const [state, setState] = useState("idle"); // idle | active | done
  const showTimer = useRef(null);
  const hideTimer = useRef(null);

  useEffect(() => {
    return onLoadingChange((count) => {
      if (count > 0) {
        clearTimeout(hideTimer.current);
        // Already visible: continue without restarting.
        setState((s) => (s === "idle" ? s : "active"));
        if (!showTimer.current) {
          showTimer.current = setTimeout(() => setState("active"), 150);
        }
      } else {
        clearTimeout(showTimer.current);
        showTimer.current = null;
        setState((s) => (s === "active" ? "done" : s));
        hideTimer.current = setTimeout(() => setState("idle"), 450);
      }
    });
  }, []);

  return (
    <div
      className={`es-progress${state !== "idle" ? " is-active" : ""}${state === "done" ? " is-done" : ""}`}
      role="progressbar"
      aria-hidden={state === "idle"}
      aria-label="Loading"
    >
      <div className="es-progress-bar" />
    </div>
  );
}

export default TopProgress;
