import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// A new page starts at the top. Going Back keeps the browser's position,
// and links to a #section are left alone.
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
