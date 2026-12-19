import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Box,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  Expand,
  History,
  Keyboard,
  Layers,
  NotebookPen,
  Settings2,
  CirclePlay,
  Shuffle,
  TimerReset,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Target,
} from 'lucide-react';
import { puzzleId } from './scrambles';
import { Diagram } from './Diagram';
import { Penalties, SolveActions } from './SolveActions';
import { Dialogs } from './Dialogs';
import { blind, events, roundSize } from './model';
import type { EventId, Solve } from './model';
import { change, prefs, restore, useDB } from './storage';
import { format, describe, effective, single, score, rolling, roundScore } from './stats';
import {
  cancel,
  copy,
  current,
  deck,
  external,
  inspect,
  inspection,
  listen,
  lostPointer,
  open,
  pointer,
  reset,
  scramble,
  screen,
  split,
  timer,
} from './controller';
import { penalty } from './engine';
import { session } from './model';
import { RecordBurst } from './RecordBurst';
import { clearPreview, usePreview, warmPreview } from './preview';

const PreviewRenderer = lazy(() => import('./PreviewRenderer'));
function PreviewHost() {
  const mount = usePreview((s) => s.warm && !s.failed);
  useEffect(() => clearPreview, []);
  return mount ? (
    <Suspense fallback={null}>
      <PreviewRenderer />
    </Suspense>
  ) : null;
}

function Digits({ last }: { last?: Solve }) {
  const { phase } = screen();
  const { settings: p } = useDB((s) => s.data);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!timer.active || (phase === 'running' && p.hide)) return;
    let frame = 0;
    const draw = () => {
      setTick(performance.now());
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [phase, p.hide]);
  const timing = phase === 'running';
  const elapsed = Math.max(0, tick - (timer.inspect ?? tick));
  const inspect = timer.inspecting;
  const alert = penalty(elapsed);
  const state =
    phase === 'holding'
      ? 'Keep holding'
      : phase === 'ready'
        ? 'Release to start'
        : timing
          ? 'Solving'
          : phase === 'inspection'
            ? 'Inspection'
            : phase === 'cancelled'
              ? 'Cancelled'
              : last?.status === 'OK' && last.plus
                ? 'Penalty +' + last.plus * 2
                : last
                  ? 'Complete'
                  : 'Standby';
  const value = inspect
    ? alert === 'OK'
      ? String(p.countdown ? 15 - Math.floor(elapsed / 1000) : Math.floor(elapsed / 1000))
      : alert
    : timing && p.hide
      ? '•••'
      : timer.active
        ? format(timing ? Math.max(0, tick - timer.start) : 0, p.digits)
        : last && last.status !== 'OK'
          ? last.status
          : format(last ? effective(last) : 0, p.digits);
  const [whole, fraction] = value.split('.');
  const progress =
    phase === 'holding' ? Math.max(0, (tick - timer.held) / p.hold) : inspect ? elapsed / 15000 : phase === 'ready' ? 1 : 0;
  return (
    <>
      <span className={'st-state' + (!timer.active && last && (last.status !== 'OK' || last.plus) ? ' st-penalty' : '')} role="status">
        <i />
        {state}
        {!timer.active && last && <span className="sr-only">{describe(last)}</span>}
        {inspect && elapsed >= 8000 ? ' · ' + (elapsed >= 12000 ? '12' : '8') + ' seconds' : ''}
        {timing && penalty(timer.start - (timer.inspect ?? timer.start)) !== 'OK' ? ' · ' + penalty(timer.start - timer.inspect!) : ''}
      </span>
      <span
        className="st-digits"
        data-testid="digits"
        style={{
          fontSize:
            'min(' +
            p.size * 0.255 +
            'dvh, ' +
            (35 * p.size) / 100 +
            'cqw, calc(var(--digit-space, 151cqw) / ' +
            (whole.length + (fraction?.length ?? 0) * 0.78 + 0.35) +
            ')' +
            ', calc(87cqh - 51px))',
        }}
      >
        {whole}
        {fraction && <span>.{fraction}</span>}
      </span>
      <span className="st-gauge">
        <i style={{ transform: 'scaleX(' + Math.min(progress, 1) + ')' }} />
      </span>
    </>
  );
}
function Notation({ text, scale }: { text: string; scale: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [overflow, mark] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const watch = new ResizeObserver(() => mark(el.scrollHeight > el.clientHeight + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, [text, scale]);
  return (
    <button
      ref={ref}
      className={'st-notation' + (text.length > 90 ? ' st-long' : '') + (overflow ? ' st-more' : '')}
      data-testid="scramble"
      onPointerEnter={puzzleId(current().event) === '3x3x3' ? warmPreview : undefined}
      style={{ fontSize: 'calc(var(--alg) * ' + scale / 100 + ')' }}
      onClick={() => open('Preview')}
    >
      {text || 'Generating…'}
    </button>
  );
}
export function Speed() {
  const { data: d, error, undo } = useDB();
  const { settings: p, series } = d;
  const { phase, text, message, panel, loading, problem, splitCount, connection, record } = screen();
  const { event, name } = current();
  const active = timer.active;
  const running = phase === 'running';
  const rows = useMemo(
    () => d.solves.filter((s) => s.session === d.active && s.drill === (series && series.mode !== 'round' ? series.name : '')),
    [d.active, d.solves, series],
  );
  const last = rows.at(-1);
  const best = useMemo(
    () => rows.reduce<Solve | undefined>((b, r) => (single(r) < (b ? single(b) : Infinity) ? r : b), undefined),
    [rows],
  );
  const pb = best && best === last && rows.length > 1;
  const stats = useMemo(() => [5, 12].map((n) => rolling(rows.slice(-n), n).current), [rows]);
  const finished = series && !text && series.index >= series.list.length;
  const input = p.input,
    manual = input === 'Manual';
  const chooseSolve = (row: Solve) => {
    if (matchMedia('(max-width: 760px), (hover: none)').matches) open('Solve actions', row.id);
    else inspect(row);
  };
  const changeEvent = (event: EventId) => {
    if (series && !confirm('End this drill or round? Saved solves will remain.')) return;
    const match = d.sessions.find((s) => s.event === event);
    const next = match ?? session(event);
    change({ active: next.id, sessions: match ? d.sessions : [...d.sessions, next], series: null });
    reset();
  };
  useEffect(listen, []);
  const hint = external() ? (
    connection
  ) : manual ? (
    'Enter a time'
  ) : input === 'Two hands' ? (
    'Hold with two fingers'
  ) : input === 'Pointer' ? (
    'Press and release to start'
  ) : (
    <>
      <span className="st-keyhint">
        {inspection() ? 'Tap ' : p.hold ? 'Hold ' : 'Press '}
        <kbd>Space</kbd>
        {inspection() ? ' to inspect' : ' to start'}
      </span>
      <span className="st-touchhint">
        {p.hold && !inspection() ? 'Touch and hold' : 'Tap'} to {inspection() ? 'inspect' : 'start'}
      </span>
    </>
  );
  return (
    <div
      className={'speed' + (p.light ? ' st-light' : '') + (running && p.focus ? ' st-focused' : '')}
      data-phase={phase}
      onClickCapture={(e) => {
        const control = (e.target as Element).closest('button,a');
        if (e.detail > 0 && control instanceof HTMLElement) control.blur();
      }}
    >
      {puzzleId(event) === '3x3x3' && <PreviewHost />}
      <header className="topbar" inert={active}>
        <div className="st-pickers">
          <label>
            <Box />
            <select
              aria-label="Event"
              value={event}
              onChange={(e) => {
                changeEvent(e.target.value as EventId);
                e.target.blur();
              }}
            >
              {Object.entries(events).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button onClick={() => open('Sessions')} title={name}>
            <Layers />
            <span>{name}</span>
            <ChevronDown />
          </button>
        </div>
        <div className="st-actions">
          <button title={p.sound ? 'Mute sound' : 'Enable sound'} onClick={() => prefs({ sound: !p.sound })}>
            {p.sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button title="Timer settings" onClick={() => open('Settings')}>
            <Settings2 />
          </button>
        </div>
      </header>
      <main>
        <section className="st-scramble" inert={active} aria-label="Scramble">
          <div className="st-label">
            <Shuffle />
            <span className="st-scramble-name">
              {series
                ? (series.mode === 'sequence' ? 'Sequence practice' : series.name) +
                  (series.mode === 'round' ? ' · ' + Math.min(series.index + 1, series.list.length) + ' / ' + series.list.length : '')
                : 'Scramble'}
            </span>
            <button className="st-copy-alg" title="Copy scramble" disabled={!text} onClick={() => void copy(text)}>
              <Copy />
            </button>
            <button title="Scramble options" onClick={() => open('Scrambles')}>
              <Ellipsis />
            </button>
            <button disabled={!text} className="st-mobile-preview" onClick={() => open('Preview')}>
              Preview
            </button>
            {puzzleId(event) === '3x3x3' && (
              <button
                disabled={!text}
                className="st-follow"
                aria-label="Follow scramble"
                onPointerEnter={warmPreview}
                onFocus={warmPreview}
                onClick={() => open('Follow scramble')}
              >
                <CirclePlay /> Follow<span>scramble</span>
              </button>
            )}
          </div>
          <div className="st-sequence">
            {!series && (
              <button title="Previous scramble" disabled={loading || !deck().previous} onClick={() => void scramble('back')}>
                <ChevronLeft />
              </button>
            )}
            {problem ? (
              <button onClick={() => void scramble('next')}>Generation failed · Retry</button>
            ) : finished ? (
              <button onClick={() => open('Training')}>Round complete · Review results</button>
            ) : (
              <Notation text={text} scale={p.notation} />
            )}
            {!series && (
              <button title="Next scramble" disabled={loading} onClick={() => void scramble('next')}>
                <ChevronRight />
              </button>
            )}
          </div>
        </section>
        <section className={'st-stage' + (last && !active ? ' st-ended' : '')}>
          {record && pb && last?.id === record.id && <RecordBurst key={record.id} variation={record.variation} />}
          <button
            className="st-pad"
            aria-label="Timing surface"
            onPointerDown={(e) => pointer(e, true)}
            onPointerUp={(e) => pointer(e, false)}
            onLostPointerCapture={(e) => lostPointer(e.pointerId)}
            onPointerCancel={() => cancel()}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (manual && text && !external()) open('Manual entry');
            }}
          >
            <Digits last={last} />
            <span className="st-hint">
              {!text && !active && !finished
                ? problem
                  ? 'Retry the scramble above'
                  : 'Preparing scramble'
                : last && !active
                  ? ' '
                  : active
                    ? running
                      ? external()
                        ? 'External timer'
                        : timer.source === 'keyboard'
                          ? 'Space to stop'
                          : 'Tap to stop'
                      : phase === 'inspection'
                        ? p.hold
                          ? 'Hold and release to start'
                          : 'Release to start'
                        : ' '
                    : finished
                      ? 'Round complete'
                      : hint}
            </span>
          </button>
          {active ? (
            <div className="st-controls">
              <button onClick={cancel}>
                <X />
                Cancel
              </button>
              {running && <button onClick={split}>Split {p.phases.split(',')[splitCount] || splitCount + 1}</button>}
            </div>
          ) : (
            <div className="st-controls">
              {last && (
                <>
                  {pb && (
                    <span className="st-pb">
                      <Trophy />
                      Personal best
                    </span>
                  )}
                  <button className="st-more-actions" onClick={() => open('Solve actions', last.id)}>
                    Solve actions <ChevronDown />
                  </button>
                  <button className="st-edit-last" onClick={() => inspect(last)}>
                    Edit <NotebookPen />
                  </button>
                  <Penalties row={last} />
                </>
              )}
              {p.goal > 0 && <span className={last && effective(last) <= p.goal ? 'st-pb' : ''}>Goal {format(p.goal)}</span>}
            </div>
          )}
        </section>
        {last && (
          <section className="st-log" aria-label="Recent solves" inert={active}>
            <button className="st-log-heading" onClick={() => open('History')}>
              Recent <span>solves</span> <ArrowUpRight />
            </button>
            {rows
              .slice(-5)
              .reverse()
              .map((r, i) => (
                <div className="st-entry" key={r.id}>
                  <button className="st-time" onClick={() => chooseSolve(r)}>
                    <small>#{rows.length - i}</small>
                    {r === best && rows.length > 1 && <Trophy aria-label="Best solve" />}
                    <strong>{describe(r)}</strong>
                  </button>
                  <SolveActions row={r} />
                </div>
              ))}
          </section>
        )}
        <div className="st-summary" inert={active}>
          {stats.map((v, i) => (
            <button key={i} disabled={v === null} onClick={() => open('Average', '', rows.slice(i ? -12 : -5))}>
              <span>Ao{i ? 12 : 5}</span>
              <strong>{score(v)}</strong>
            </button>
          ))}
          <button disabled={!best} onClick={() => best && inspect(best)}>
            <span>Best</span>
            <strong>{score(best ? single(best) : null)}</strong>
          </button>
        </div>
        <div className="st-bottom" inert={active}>
          <div className={series ? 'st-recent' : 'st-inspection'}>
            {series ? (
              <button onClick={() => open('Training')}>
                <Target />
                {series.mode === 'round'
                  ? 'Unofficial · ' +
                    score(
                      roundScore(
                        rows.filter(
                          (s) =>
                            s.round === series.id &&
                            Math.floor(s.slot! / roundSize(event)) === Math.floor((series.index - 1) / roundSize(event)),
                        ),
                      ),
                    )
                  : 'Drill · ' + rows.length + ' reps'}
              </button>
            ) : (
              <button
                aria-pressed={inspection()}
                disabled={blind(event) || manual || external()}
                onClick={() => prefs({ inspection: !p.inspection })}
              >
                <TimerReset />
                Inspection <span className="st-switch" />
              </button>
            )}
          </div>
          <nav aria-label="Timer tools">
            <button onClick={() => open('History')}>
              <History />
              History <small>{rows.length}</small>
            </button>
            <button onClick={() => open('Analytics')}>
              <ChartNoAxesCombined />
              Analytics
            </button>
            <button onClick={() => open('Training')}>
              <Target />
              Training
            </button>
            <button disabled={!text || external()} onClick={() => open('Manual entry')}>
              <Keyboard />
              Manual
            </button>
          </nav>
        </div>
        {text && p.diagram && (
          <button
            title="Expand scramble preview"
            inert={active}
            className="st-net"
            onPointerEnter={puzzleId(event) === '3x3x3' ? warmPreview : undefined}
            onClick={() => open('Preview')}
          >
            <Diagram text={text} event={event} orientation={p.orientation} />
            <Expand />
          </button>
        )}
      </main>
      {error && (
        <button className="st-error" onClick={() => open('Settings')}>
          {error}
        </button>
      )}
      {panel && <Dialogs rows={rows} />}
      {!panel && message && (
        <div role="status" className="st-toast">
          {message}
        </div>
      )}
      {!panel && undo && !active && (
        <button
          className="st-undo"
          onClick={() => {
            restore();
            reset();
          }}
        >
          Undo change
        </button>
      )}
    </div>
  );
}
