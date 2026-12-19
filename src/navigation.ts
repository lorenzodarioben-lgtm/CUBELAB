let guard: (() => boolean) | undefined;
let cleanup: (() => void) | undefined;
export function setGuard(active: () => boolean, exit: () => void) {
  guard = active;
  cleanup = exit;
}
export function isBusy() {
  return !!guard?.();
}
export function canLeave(unload = false) {
  return !isBusy() || (!unload && window.confirm('Leave this studio? Any active attempt will be discarded.'));
}
export function leave() {
  cleanup?.();
  cleanup = guard = undefined;
}
