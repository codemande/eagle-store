import { useEffect, useState } from "react";
import { onSlowChange } from "../../services/serverWake";
import ToastCard from "../toast/ToastCard";
import "../toast/Toast.css";
import "./ServerWakeNotice.css";

// Shown while a request is slow, e.g. the free-tier API waking from sleep.
function ServerWakeNotice() {
  const [slow, setSlow] = useState(0);
  useEffect(() => onSlowChange(setSlow), []);

  if (slow === 0) return null;
  return (
    <div className="es-wake" role="status" aria-live="polite">
      <ToastCard
        type="info"
        icon={<span className="es-spinner es-wake-spinner" />}
        title="Waking up the server…"
        message="This free demo sleeps when nobody is using it. The first load can take up to a minute."
      />
    </div>
  );
}

export default ServerWakeNotice;
