// The initial theme is applied by an inline script in index.html to avoid a
// flash. localStorage "theme" holds "light" | "dark"; otherwise the system
// preference is followed.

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
    /* storage blocked (private mode) */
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

// Follow system changes until the user picks a theme.
media?.addEventListener?.("change", (e) => {
  if (!saved()) apply(e.matches ? "dark" : "light", true);
});

// Sync across tabs.
window.addEventListener("storage", (e) => {
  if (e.key === KEY && (e.newValue === "light" || e.newValue === "dark")) apply(e.newValue, false);
});
