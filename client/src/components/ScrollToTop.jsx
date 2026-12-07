import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Scroll to top on navigation, except on Back and #hash links.
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    if (navType === "POP" || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash, navType]);

  return null;
}

export default ScrollToTop;
