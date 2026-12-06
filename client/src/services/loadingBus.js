// Counts work in progress (API requests, page code downloads) so the top
// progress bar can show while anything is loading.
let active = 0;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn(active));

export function startLoading() {
  active += 1;
  emit();
}

export function stopLoading() {
  active = Math.max(0, active - 1);
  emit();
}

export function onLoadingChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
