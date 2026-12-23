import { Modes } from './components/Modes';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/instrument-sans/standard.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/geist-mono';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/mobile.css';
import './styles/nxn.css';
import './styles/speed.css';
import './styles/modes.css';
import './styles/guide.css';
import './styles/recent.css';
import { flushSync } from 'react-dom';
import { canLeave, isBusy, leave, setGuard } from './navigation';

const root = createRoot(document.getElementById('root')!);
let virtual: ReturnType<typeof import('./virtual').createVirtual> | undefined;
let current: boolean | undefined;
let revision = 0;
async function route() {
  const speed = location.hash === '#/timer';
  const token = ++revision;
  if (current === speed) return;

  const restoreRoute = () => history.pushState(null, '', current ? '#/timer' : location.pathname + location.search);
  // Ask before asynchronous preparation or animation can change the attempt.
  const guarded = isBusy();
  if (guarded && !canLeave()) return restoreRoute();

  try {
    // Keep the current workspace live until the next one can paint.
    const timer = speed ? await import('./speed/Speed') : null;
    if (timer) await (await import('./speed/storage')).load();
    if (token !== revision) return;
    const studio = speed ? null : await (virtual ??= (await import('./virtual')).createVirtual());
    if (token !== revision) return;

    const swap = () => {
      if (token !== revision) return;
      // The current studio remains usable while the incoming code loads.
      if (!guarded && !canLeave()) return restoreRoute();
      leave();
      current = speed;
      if (studio) setGuard(studio.busy, studio.leave);
      document.title = speed ? 'Speed Timer · CUBELAB' : 'CUBELAB — The interactive cubing studio';
      flushSync(() =>
        root.render(
          <StrictMode>
            <Modes timer={speed} />
            {timer ? <timer.Speed /> : studio?.view}
          </StrictMode>,
        ),
      );
    };
    const animate = current !== undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.dataset.destination = speed ? 'timer' : 'virtual';
    if (animate && document.startViewTransition) {
      await document.startViewTransition(swap).updateCallbackDone;
    } else {
      swap();
      if (animate)
        document.querySelector('.app main, .speed main')?.animate(
          [
            {
              opacity: 0.1,
              transform: 'translateX(var(--studio-offset))',
            },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 265, easing: 'cubic-bezier(.22,.78,.24,1)' },
        );
    }
  } catch (error) {
    console.error(error);
    if (token === revision) root.render(<p role="alert">CUBELAB could not load this studio. Reload the page to try again.</p>);
  }
}
window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', (e) => {
  if (!canLeave(true)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
void route();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // It downloads the whole app for offline use: let the studio load and settle first.
  window.addEventListener('load', () => {
    window.setTimeout(() => void navigator.serviceWorker.register('/sw.js').catch(() => undefined), 3000);
  });
}
