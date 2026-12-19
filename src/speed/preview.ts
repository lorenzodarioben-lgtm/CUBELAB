import { create } from 'zustand';
import { use } from 'react';
import { loadKPuzzle } from '../core/puzzle/kpattern';
import type { OrbitRig } from '../components/stage/orbitRig';
import type { CubeEngine } from '../core/engine/cubeEngine';

// A first use() of an already resolved promise can still suspend the dialog.
// Share the synchronous value as soon as the timer's puzzle definition loads.
const puzzle = loadKPuzzle();
let resolved: Awaited<typeof puzzle> | undefined;
void puzzle.then((kp) => {
  resolved = kp;
});
export function useGuidePuzzle() {
  return resolved ?? use(puzzle);
}

type Target = { slot: HTMLElement; engine: CubeEngine };
interface PreviewState {
  warm: boolean;
  failed: boolean;
  target?: Target;
  ready?: CubeEngine;
  rig?: OrbitRig;
}
const initial = { warm: false, failed: false, target: undefined, ready: undefined, rig: undefined };
export const usePreview = create<PreviewState>(() => initial);
let expiry = 0;
export function clearPreview() {
  window.clearTimeout(expiry);
  usePreview.setState(initial);
}

// Only warm on intent. The demand-rendered scene sleeps between openings.
export function warmPreview() {
  if (usePreview.getState().target) return;
  window.clearTimeout(expiry);
  usePreview.setState({ warm: true });
  expiry = window.setTimeout(clearPreview, 45000);
}
export function attachPreview(slot: HTMLElement, engine: CubeEngine) {
  window.clearTimeout(expiry);
  usePreview.setState({ warm: true, target: { slot, engine } });
  return () => {
    if (usePreview.getState().target?.slot !== slot) return;
    usePreview.setState({ target: undefined, ready: undefined });
    warmPreview();
  };
}
