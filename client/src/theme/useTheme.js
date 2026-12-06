import { useSyncExternalStore } from "react";
import { getTheme, subscribe } from "./theme";

// Current theme ("light" | "dark"); re-renders when it changes.
export default function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => "light");
}
