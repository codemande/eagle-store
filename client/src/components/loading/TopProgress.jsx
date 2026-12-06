import { useEffect, useRef, useState } from "react";
import { onLoadingChange } from "../../services/loadingBus";

// Thin green bar across the top of the page while data or a page is loading.
// It only appears if loading takes longer than 150 ms, so fast requests
// don't make it flicker.
function TopProgress() {
  const [state, setState] = useState("idle"); // idle | active | done
  const showTimer = useRef(null);
  const hideTimer = useRef(null);

  useEffect(() => {
    return onLoadingChange((count) => {
      if (count > 0) {
        clearTimeout(hideTimer.current);
        // Already showing (or finishing): keep going without a restart.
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
