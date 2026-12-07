import { useSyncExternalStore } from "react";
import { getTheme, subscribe } from "./theme";

export default function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => "light");
}
