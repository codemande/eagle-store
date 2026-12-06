import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_NAME, DEFAULT_DESCRIPTION, DEFAULT_IMAGE, absoluteUrl } from "./site";

// Sets the page title, description, social preview tags (Open Graph and
// Twitter), canonical link and optional structured data (JSON-LD) for the
// current page. Put one <Seo /> in each page. It renders nothing.
//
//   <Seo title="Shop" description="..." />
//   <Seo title={product.name} image={product.image} type="product" jsonLd={{...}} />
//   <Seo title="My Orders" noindex />   // private pages stay out of Google
function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function Seo({ title, description, image, type = "website", noindex = false, jsonLd }) {
  const { pathname } = useLocation();
  const jsonText = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | Plants delivered to your door`;
    const desc = (description || DEFAULT_DESCRIPTION).replace(/\s+/g, " ").trim().slice(0, 160);
    const url = absoluteUrl(pathname);
    const img = absoluteUrl(image || DEFAULT_IMAGE);

    document.title = fullTitle;
    setMeta("name", "description", desc);
    setMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    setLink("canonical", url);

    setMeta("property", "og:site_name", SITE_NAME);
    setMeta("property", "og:type", type);
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:url", url);
    setMeta("property", "og:image", img);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", fullTitle);
    setMeta("name", "twitter:description", desc);
    setMeta("name", "twitter:image", img);

    if (!jsonText) return undefined;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.seo = "page";
    script.textContent = jsonText;
    document.head.appendChild(script);
    return () => script.remove();
  }, [title, description, image, type, noindex, jsonText, pathname]);

  return null;
}

export default Seo;
