// Light / dark theme. The first choice is made by a tiny script in
// index.html before the page draws (so there is no flash); this file keeps
// it in sync afterwards.
// Saved choice: localStorage "theme" = "light" | "dark". No saved choice =
// follow the device setting, and keep following it if it changes.

const KEY = "theme";
const listeners = new Set();
const media = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(prefers-color-scheme: dark)")
  : null;

function saved() {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function getTheme() {
  const t = document.documentElement.dataset.theme;
  return t === "dark" ? "dark" : "light";
}

function apply(theme, animate) {
  const root = document.documentElement;
  if (animate && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-switching");
    window.setTimeout(() => root.classList.remove("theme-switching"), 350);
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0f1310" : "#4a891c");
  listeners.forEach((fn) => fn());
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: still switch for this visit */
  }
  apply(theme, true);
}

export function toggleTheme() {
  setTheme(getTheme() === "dark" ? "light" : "dark");
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Follow the device setting while the shopper hasn't picked one.
media?.addEventListener?.("change", (e) => {
  if (!saved()) apply(e.matches ? "dark" : "light", true);
});

// Keep several open tabs in step.
window.addEventListener("storage", (e) => {
  if (e.key === KEY && (e.newValue === "light" || e.newValue === "dark")) apply(e.newValue, false);
});
