// Tracks API requests that are taking a long time. On the free hosting plan
// the API server goes to sleep after about 15 idle minutes, and the first
// request then takes up to a minute while it wakes up. The site shows a
// friendly "waking up the server" note meanwhile (components/loading/ServerWakeNotice).
export const SLOW_AFTER_MS = 4000;

let slow = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(slow));

// Call when a request starts; call the returned function when it ends.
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
