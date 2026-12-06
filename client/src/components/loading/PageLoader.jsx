import { useEffect } from "react";
import { startLoading, stopLoading } from "../../services/loadingBus";

// Shown while a page's code is downloading (first visit to that page).
function PageLoader() {
  useEffect(() => {
    startLoading();
    return stopLoading;
  }, []);

  return (
    <div className="es-page-loader" role="status">
      <span className="es-spinner" aria-hidden="true" />
      <p>Loading…</p>
    </div>
  );
}

export default PageLoader;
