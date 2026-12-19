import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Focus, Pause, Play, RotateCcw, Repeat1 } from 'lucide-react';
import { attachPreview, useGuidePuzzle, usePreview } from './preview';
import { FirstFrame } from './FirstFrame';
import { CubeEngine } from '../core/engine/cubeEngine';
import { createSolvedState, applyMoves, stateFacelets } from '../core/puzzle/cubeState';
import { patternFacelets } from '../core/puzzle/kpattern';
import { formatAlg, invertMove } from '../core/puzzle/notation';
import { Diagram } from './Diagram';
import { guideMoves, instruction } from './guide';

export default function CubeViewer({
  text,
  orientation = '',
  guide = false,
}: {
  text: string;
  orientation?: string;
  guide?: boolean;
}) {
  const kp = useGuidePuzzle();
  const model = useMemo(() => {
    const alg = guide ? text : (text + ' ' + orientation).trim();
    try {
      const moves = guideMoves(alg);
      const solved = createSolvedState(kp);
      const final = applyMoves(solved, moves);
      // Never teach a sequence whose physical end state differs from the net.
      if (!moves.length || stateFacelets(final) !== patternFacelets(kp.defaultPattern().applyAlg(alg))) return null;
      const start = guide ? solved : final;
      return { moves, solved, engine: new CubeEngine(start), facelets: stateFacelets(start) };
    } catch {
      return null;
    }
  }, [text, orientation, guide, kp]);
  const slot = useRef<HTMLDivElement>(null);
  const flat = usePreview((s) => s.failed);
  const ready = usePreview((s) => !!model && s.ready === model.engine);
  const rig = usePreview((s) => s.rig);
  useLayoutEffect(() => {
    if (model && slot.current && !flat) return attachPreview(slot.current, model.engine);
    return undefined;
  }, [model, flat]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(guide);
  const [countdown, setCountdown] = useState(guide ? 2 : 0);
  const [moving, setMoving] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [speed, setSpeed] = useState(1);
  const rate = speed * 1.5;
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef({ x: 0, y: 0 });
  useLayoutEffect(() => {
    if (!rig || !slot.current) return;
    const { x, y } = pending.current;
    if (x || y) rig.rotateBy(x, y, slot.current.clientHeight);
    pending.current = { x: 0, y: 0 };
  }, [rig]);
  const strip = useRef<HTMLDivElement>(null);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = model?.moves.length ?? 0;
  const done = step === count && !moving;
  const loaded = ready || flat;
  const pause = useCallback(() => {
    setPlaying(false);
    setCountdown(0);
  }, []);

  useEffect(() => {
    if (!guide) return;
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [guide, pause]);

  // The opening frame is already visible while the live renderer initializes.
  useEffect(() => {
    if (!countdown) return;
    const id = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  // Seeking or replaying a move always starts from its exact integer state.
  const go = useCallback(
    (next: number, replay = false) => {
      if (!model || model.engine.isBusy()) return;
      const { engine, solved, moves } = model;
      const back = next === step - 1 && !replay;
      if (next === 0 && !back) {
        engine.replaceState(solved, 'restart');
      } else {
        if (!back && next !== step + 1) engine.replaceState(applyMoves(solved, moves.slice(0, next - 1)), 'seek');
        const move = back ? invertMove(moves[next]) : moves[next - 1];
        const durationMs = flat || reduced ? 0 : (move.turns === 2 ? 880 : 620) / rate;
        setReversing(back);
        setMoving(true);
        engine.enqueue(move, { source: 'scramble', durationMs });
        void engine.whenIdle().then(() => setMoving(false));
      }
      setStep(next);
    },
    [step, model, rate, flat, reduced],
  );
  useEffect(() => {
    if (!playing || moving || done || !loaded || countdown) return;
    const id = window.setTimeout(() => go(step + 1), step ? 1450 / rate : 0);
    return () => clearTimeout(id);
  }, [playing, moving, done, step, go, rate, loaded, countdown]);
  useEffect(() => {
    const el = strip.current;
    const button = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && step === 0) el.scrollLeft = 0;
    if (el && button)
      el.scrollTo({ left: button.offsetLeft - (el.clientWidth - button.offsetWidth) / 2, behavior: reduced ? 'instant' : 'smooth' });
  }, [step, reduced]);
  if (!model)
    return (
      <>
        <div className="st-large">
          <Diagram event="333" text={text} orientation={orientation} />
        </div>
        <p>This notation is only available in the 2D net.</p>
      </>
    );
  const { moves } = model;
  const undoing = moving && reversing;
  const current = undoing ? instruction(invertMove(moves[step])) : step ? instruction(moves[step - 1]) : null;
  const seek = (index: number) => {
    pause();
    go(index, true);
  };
  const canStep = loaded && !moving;
  return (
    <>
      <div className="st-viewer" data-ready={loaded}>
        {flat ? (
          <>
            <Diagram event="333" text={guide ? formatAlg(moves.slice(0, step)) : text} orientation={orientation} />
            <small>3D unavailable · 2D net</small>
          </>
        ) : (
          <>
            <div
              className="st-orbit"
              ref={slot}
              role="img"
              aria-label="Classic Stickered 3×3. Drag to rotate the view."
              onPointerDown={(e) => {
                if (!e.isPrimary) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const dx = e.clientX - drag.current.x,
                  dy = e.clientY - drag.current.y;
                if (rig) rig.rotateBy(dx, dy, e.currentTarget.clientHeight);
                else {
                  pending.current.x += dx;
                  pending.current.y += dy;
                }
                drag.current = { x: e.clientX, y: e.clientY };
              }}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
            />
            {!ready && <FirstFrame facelets={model.facelets} />}
            <button
              title="Reset view"
              onClick={() => {
                rig?.reset();
              }}
            >
              <Focus />
            </button>
            <small>Drag to rotate</small>
          </>
        )}
      </div>
      {guide && (
        <>
          <div className="st-instruction" aria-live="polite">
            <small>
              {undoing
                ? 'Undo move ' + (step + 1)
                : done
                  ? 'Scramble complete'
                  : step
                    ? 'Move ' + step + ' of ' + count
                    : count + ' moves · Start solved'}
            </small>
            <strong>{current ? current.description : 'White on top, green facing you'}</strong>
            <small>
              {current ? (
                'Read directions looking straight at the turning face.'
              ) : countdown ? (
                <span className="st-countdown" key={countdown}>
                  Starting in {countdown} {countdown === 1 ? 'second' : 'seconds'}
                </span>
              ) : (
                'Press Play or step through one turn at a time.'
              )}
            </small>
          </div>
          <div className="st-moves" ref={strip}>
            {moves.map((move, i) => (
              <button
                key={i}
                aria-label={'Show move ' + (i + 1) + ' · ' + instruction(move).description}
                disabled={!canStep}
                aria-current={step === i + 1 ? 'step' : undefined}
                data-past={i + 1 < step}
                onClick={() => seek(i + 1)}
              >
                {instruction(move).label}
              </button>
            ))}
          </div>
          <div className="st-playback">
            <button
              title="Restart scramble"
              disabled={!canStep || !step}
              onClick={() => {
                seek(0);
                rig?.reset();
              }}
            >
              <RotateCcw />
            </button>
            <button
              title="Previous move"
              disabled={!canStep || !step}
              onClick={() => {
                pause();
                go(step - 1);
              }}
            >
              <ChevronLeft />
            </button>
            <button
              className="primary"
              disabled={!loaded && !playing}
              onClick={() => {
                if (done) {
                  go(0, true);
                  rig?.reset();
                  setPlaying(true);
                } else if (playing) pause();
                else setPlaying(true);
              }}
            >
              {playing && !done ? (
                <>
                  <Pause />
                  Pause
                </>
              ) : (
                <>
                  <Play />
                  {done ? 'Replay' : 'Play'}
                </>
              )}
            </button>
            <button title="Next move" disabled={!canStep || step === count} onClick={() => seek(step + 1)}>
              <ChevronRight />
            </button>
            <button title="Replay this move" disabled={!canStep || !step} onClick={() => seek(step)}>
              <Repeat1 />
            </button>
            <select aria-label="Playback speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
              {[0.5, 1, 1.5, 2].map((n) => (
                <option value={n} key={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
        </>
      )}
    </>
  );
}
