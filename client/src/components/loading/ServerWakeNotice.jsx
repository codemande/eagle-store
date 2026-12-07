import { useEffect, useState } from "react";
import { onSlowChange } from "../../services/serverWake";
import "./ServerWakeNotice.css";

// Shown while a request is slow, e.g. the free-tier API waking from sleep.
function ServerWakeNotice() {
  const [slow, setSlow] = useState(0);
  useEffect(() => onSlowChange(setSlow), []);

  if (slow === 0) return null;
  return (
    <div className="es-wake" role="status" aria-live="polite">
      <span className="es-spinner es-wake-spinner" aria-hidden="true" />
      <span>
        <strong>Waking up the server…</strong>
        <small>This free demo sleeps when nobody is using it. The first load can take up to a minute.</small>
      </span>
    </div>
  );
}

export default ServerWakeNotice;
