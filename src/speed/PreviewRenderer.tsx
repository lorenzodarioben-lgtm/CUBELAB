import { useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CubeScene } from '../components/stage/StageCanvas';
import { StageBoundary } from '../components/stage/Stage';
import { OrbitRig } from '../components/stage/orbitRig';
import { CubeEngine } from '../core/engine/cubeEngine';
import { DEFAULT_SETTINGS } from '../core/persistence/settings';
import { createSolvedState } from '../core/puzzle/cubeState';
import { useGuidePuzzle, usePreview } from './preview';

const settings = { ...DEFAULT_SETTINGS, cubeStyle: 'stickered', quality: 'high' } as const;
function supportsWebGL() {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!context;
  } catch {
    return false;
  }
}
const supported = supportsWebGL();
function fail() {
  usePreview.getState().target?.engine.fastForward();
  usePreview.setState({ failed: true });
}

export default function PreviewRenderer() {
  const kp = useGuidePuzzle();
  const target = usePreview((s) => s.target);
  const parked = useRef<HTMLDivElement>(null);
  const host = useMemo(() => document.createElement('div'), []);
  const idle = useMemo(() => new CubeEngine(createSolvedState(kp)), [kp]);
  const registry = useMemo(() => ({ meshes: [] }), []);
  const { rig, engine } = useMemo(() => ({ rig: new OrbitRig(), engine: target?.engine ?? idle }), [target, idle]);

  // Move the same portal into the dialog so switching views preserves the
  // WebGL context, lighting, GPU buffers and compiled shader programs.
  useLayoutEffect(() => {
    if (!supported) return fail();
    const parent = target?.slot ?? parked.current!;
    parent.appendChild(host);
    usePreview.setState({ rig });
    return () => host.remove();
  }, [target, host, rig]);
  if (!supported) return null;
  return (
    <>
      <div className="st-parked" aria-hidden ref={parked} />
      {createPortal(
        <StageBoundary fallback={null} onError={fail}>
          <CubeScene
            engine={engine}
            rig={rig}
            registry={registry}
            settings={settings}
            reduced={matchMedia('(prefers-reduced-motion: reduce)').matches}
            onReady={() => {
              if (usePreview.getState().target?.engine === engine) usePreview.setState({ ready: engine });
            }}
          />
        </StageBoundary>,
        host,
      )}
    </>
  );
}
