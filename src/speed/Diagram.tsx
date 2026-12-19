import { memo, useEffect, useRef, useState } from 'react';
import { cube3x3x3 } from 'cubing/puzzles';
import { patternFacelets } from '../core/puzzle/kpattern';
import { puzzleId } from './scrambles';
import type { EventId } from './model';

const colors: Record<string, string> = { U: '#f6f3ea', R: '#eb5347', F: '#33ba82', L: '#ff913b', B: '#508fe9', D: '#ffda55' };
export const Diagram = memo(function Diagram({
  event,
  text,
  orientation,
  three = false,
}: {
  event: EventId;
  text: string;
  orientation: string;
  three?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [state, set] = useState<{ key: string; facelets?: string; error?: boolean }>();
  const puzzle = puzzleId(event);
  const alg = text + (/^\d/.test(puzzle) && orientation ? ' ' + orientation : '');
  const key = puzzle + alg + three;
  useEffect(() => {
    const target = host.current!;
    let stale = false;
    async function show() {
      if (!text && puzzle !== '3x3x3') return;
      if (!three && puzzle === '3x3x3') {
        const kp = await cube3x3x3.kpuzzle();
        if (!stale) set({ key, facelets: patternFacelets(kp.defaultPattern().applyAlg(alg)) });
        return;
      }
      const { TwistyPlayer } = await import('cubing/twisty');
      if (stale) return;
      if (three) {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) throw Error('WebGL unavailable');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
      const player = new TwistyPlayer({
        puzzle,
        alg,
        visualization: three ? '3D' : '2D',
        background: 'none',
        controlPanel: 'none',
        hintFacelets: 'none',
      });
      player.timestamp = 'end';
      player.style.cssText = 'width:100%;height:100%;';
      target.replaceChildren(player);
      set({ key });
    }
    void show().catch(() => {
      if (!stale) set({ key, error: true });
    });
    return () => {
      stale = true;
      target.replaceChildren();
    };
  }, [puzzle, alg, text, three, key]);
  const faces = state?.key === key ? state.facelets : undefined;
  return (
    <div className="st-diagram" role="img" aria-label="Scrambled puzzle">
      <div ref={host} style={{ display: faces || (state?.key === key && state.error) ? 'none' : 'block' }} />
      {state?.key === key && state.error && <span>Preview unavailable</span>}
      {faces && (
        <svg viewBox="0 0 126 94" aria-hidden>
          {[
            [32, 0],
            [64, 32],
            [32, 32],
            [32, 64],
            [0, 32],
            [96, 32],
          ].map(([x, y], face) => (
            <g key={face} transform={'translate(' + x + ' ' + y + ')'}>
              {faces
                .slice(face * 9, face * 9 + 9)
                .split('')
                .map((f, i) => (
                  <rect
                    key={i}
                    x={(i % 3) * 10 + 0.5}
                    y={Math.floor(i / 3) * 10 + 0.5}
                    width="9"
                    height="9"
                    rx="1.35"
                    fill={colors[f]}
                  />
                ))}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
});
