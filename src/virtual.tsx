import { App } from './app/App';
import { ServicesContext } from './app/context';
import type { AppServices } from './app/context';
import { Studio } from './app/studio';
import { createUiStore } from './app/uiStore';
import type { UiStore } from './app/uiStore';
import { installDebugApi } from './app/debug';
import { loadKPuzzle } from './core/puzzle/kpattern';
import { browserStore, loadSettings } from './core/persistence/storage';
import { preparePieceMeshes } from './components/cube/pieceMeshSource';
import { renderTier } from './components/cube/renderTier';
import { createSoundPlayer } from './core/audio/sound';
import { prewarmScrambler } from './core/scramble/scrambler';
import { OrbitRig } from './components/stage/orbitRig';

function readSharedScramble(): string | null {
  const params = new URLSearchParams(window.location.search);
  const text = params.get('scramble');
  if (text === null) return null;
  params.delete('scramble');
  const query = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  return text.slice(0, 400);
}

/** Resolves when the cube is on screen, or cannot be (no WebGL): at the latest after a few seconds. */
function stageSettled(ui: UiStore): Promise<void> {
  return new Promise((resolve) => {
    const settle = () => {
      stop();
      window.clearTimeout(timer);
      resolve();
    };
    const stop = ui.subscribe((state) => state.renderer !== 'loading' && settle());
    const timer = window.setTimeout(settle, 5000);
  });
}

/** Has the pieces of the cube about to be shown shaped while the renderer is still loading. */
function shapePiecesAhead(): void {
  const { cubeStyle, quality } = loadSettings(browserStore());
  void preparePieceMeshes(cubeStyle, renderTier(quality, window.matchMedia('(pointer: coarse)').matches));
}

export async function createVirtual() {
  shapePiecesAhead();
  const kpuzzle = await loadKPuzzle();
  const sound = createSoundPlayer();
  const studio = new Studio({
    kpuzzle,
    storage: browserStore(),
    sound,
    scheduleFrame: (callback) => requestAnimationFrame(() => callback()),
  });
  const ui = createUiStore();
  const services: AppServices = { studio, ui, rig: new OrbitRig() };
  installDebugApi(studio, services.rig);

  const shared = readSharedScramble();
  if (shared) {
    void studio.newScramble({ text: shared, force: true }).then(() => {
      if (studio.state.scramble.origin === 'shared') studio.notify('info', 'Loaded a shared scramble.');
    });
  }

  // Once the cube is on screen and the browser idle, ready the turn sounds and
  // boot the scramble/solver worker, so the first turn and New Scramble are
  // instant without either holding up the cube. Purely local computation.
  const idle = (cb: () => void) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(cb, { timeout: 4000 });
    else window.setTimeout(cb, 2500);
  };
  void stageSettled(ui).then(() =>
    idle(() => {
      void sound.prepare?.();
      idle(() => void prewarmScrambler().catch(() => undefined));
    }),
  );
  return {
    view: (
      <ServicesContext value={services}>
        <App />
      </ServicesContext>
    ),
    busy: () => studio.attemptInProgress(),
    leave: () => {
      if (services.ui.getState().renderer === 'ready') services.ui.setState({ renderer: 'loading' });
      studio.discardAttempt();
      studio.playbackPause();
      studio.flushPersistence();
    },
  };
}
