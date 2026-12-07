// Flags slow requests so the UI can explain a free-tier cold start
// (Render sleeps after ~15 idle minutes).
export const SLOW_AFTER_MS = 4000;

let slow = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(slow));

export function watchRequest() {
  let fired = false;
  const timer = setTimeout(() => {
    fired = true;
    slow += 1;
    emit();
  }, SLOW_AFTER_MS);
  return () => {
    clearTimeout(timer);
    if (fired) {
      slow = Math.max(0, slow - 1);
      emit();
    }
  };
}

export function onSlowChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
