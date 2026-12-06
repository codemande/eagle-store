import { Moon, Sun } from "lucide-react";
import useTheme from "./useTheme";
import { toggleTheme } from "./theme";

// Round header button that switches between light and dark mode.
// withLabel: shows the words too (used in the mobile menu).
function ThemeToggle({ className = "", size = 20, withLabel = false }) {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;

  if (withLabel) {
    return (
      <button type="button" className={className} onClick={toggleTheme} aria-label={label}>
        {theme === "dark"
          ? <Sun size={size} strokeWidth={1.75} aria-hidden="true" />
          : <Moon size={size} strokeWidth={1.75} aria-hidden="true" />}
        {theme === "dark" ? "Light mode" : "Dark mode"}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      <Sun className="theme-toggle-sun" size={size} strokeWidth={1.75} aria-hidden="true" />
      <Moon className="theme-toggle-moon" size={size} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

export default ThemeToggle;
