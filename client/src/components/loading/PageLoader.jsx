import { useEffect } from "react";
import { startLoading, stopLoading } from "../../services/loadingBus";

function PageLoader({ label = "Loading…" }) {
  useEffect(() => {
    startLoading();
    return stopLoading;
  }, []);

  return (
    <div className="es-page-loader" role="status">
      <span className="es-spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export default PageLoader;
