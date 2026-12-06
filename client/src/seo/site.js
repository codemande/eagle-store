// Site-wide SEO settings. Set VITE_SITE_URL in client/.env (and in Vercel)
// to the live address, e.g. https://eagle-store.vercel.app
export const SITE_NAME = "Eagle Store";
export const SITE_URL = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/+$/, "");
export const DEFAULT_DESCRIPTION =
  "Shop healthy indoor plants, outdoor plants and succulents at Eagle Store. Free shipping, secure checkout and plants delivered with care.";
export const DEFAULT_IMAGE = "/og-image.jpg";

// Turns "/images/x.jpg" into "https://site/images/x.jpg"; leaves full URLs alone.
export function absoluteUrl(path) {
  if (!path) return SITE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}
