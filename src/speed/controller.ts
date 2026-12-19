import { create } from 'zustand';
import { Timer } from './engine';
import type { Phase } from './engine';
import { blind, uid } from './model';
import type { Result, Solve, Source } from './model';
import { change, read, useDB } from './storage';
import { getDeck } from './scrambles';
import { quiet, tone, unlock } from './sound';
import { connect } from './devices';
import type { Device } from './devices';
import { setGuard } from '../navigation';
import { single } from './stats';

export type Panel =
  | 'History'
  | 'Analytics'
  | 'Training'
  | 'Sessions'
  | 'Settings'
  | 'Scrambles'
  | 'Preview'
  | 'Follow scramble'
  | 'Manual entry'
  | 'Shortcuts'
  | 'Solve'
  | 'Solve actions'
  | 'Average';
interface Screen {
  record?: { id: string; variation: number };
  panel: Panel | null;
  previous: Panel | null;
  phase: Phase;
  loading: boolean;
  problem: boolean;
  text: string;
  selected: string;
  group: Solve[];
  message: string;
  device: Device | null;
  connection: string;
  splitCount: number;
}
export const screen = create<Screen>(() => ({
  panel: null,
  previous: null,
  phase: 'idle',
  loading: false,
  problem: false,
  text: '',
  selected: '',
  group: [],
  message: '',
  device: null,
  connection: '',
  splitCount: 0,
}));
export const timer = new Timer();
const update = screen.setState;
const ui = screen.getState;
let timeout = 0;
export function notify(message: string) {
  update({ message });
  clearTimeout(timeout);
  timeout = window.setTimeout(() => update({ message: '' }), 3000);
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    notify('Copied');
  } catch {
    window.prompt('Copy text', value);
  }
}
export const current = () => read().sessions.find((s) => s.id === read().active)!;
export const deck = () => getDeck(read().active, current().event);
export const inRound = () => read().series?.mode === 'round';
export const inspection = () => !blind(current().event) && (inRound() || read().settings.inspection);
export const external = () => ui().device === 'Stackmat' || ui().device === 'Bluetooth';
type Page = Pick<Screen, 'panel' | 'selected' | 'group'>;
const stack: Page[] = [];
export function open(panel: Panel | null, selected = '', group: Solve[] = []) {
  if (timer.active) return;
  const page = ui();
  if (panel && page.panel && panel !== page.panel) {
    stack.push({ panel: page.panel, selected: page.selected, group: page.group });
  } else stack.length = 0;
  update({ panel, selected, group, previous: stack.at(-1)?.panel ?? null, message: '', record: undefined });
}
export function close() {
  const page = stack.pop();
  if (page) update({ ...page, previous: stack.at(-1)?.panel ?? null, message: '' });
  else open(null);
}
export function inspect(s: Solve) {
  open('Solve', s.id);
}
let generation = 0;
export async function scramble(action: 'sync' | 'next' | 'back' = 'sync', custom?: string) {
  if (timer.active) return;
  const token = ++generation;
  const s = read().series;
  if (s) {
    update({ text: s.list[s.index] ?? '', loading: false, problem: false });
    return;
  }
  const q = deck();
  if (custom) q.insert(custom);
  if (action === 'back') q.back();
  if (q.current && action !== 'next') {
    update({ text: q.current, loading: false, problem: false });
    return;
  }
  update({ loading: true, problem: false, text: '' });
  try {
    await q.next();
    if (token === generation) update({ text: q.current, loading: false });
  } catch {
    if (token === generation) update({ problem: true, loading: false });
  }
}
export function reset() {
  if (timer.active) return;
  stack.length = 0;
  timer.phase = 'idle';
  update({ phase: 'idle', panel: null, previous: null, message: '', group: [], selected: '', record: undefined });
  void scramble();
}
type Context = Pick<Solve, 'event' | 'session' | 'scramble' | 'drill' | 'phases' | 'labels' | 'round' | 'slot'>;
function context(): Context {
  const { series, settings, active } = read();
  return {
    session: active,
    event: current().event,
    scramble: ui().text,
    labels: settings.labels,
    phases: settings.phases
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
    drill: series && series.mode !== 'round' ? series.name : '',
    ...(series?.mode === 'round' ? { round: series.id, slot: series.index } : {}),
  };
}
let attempt: Context | undefined;
let moves: string[] = [];
let variation = 0;
function save(result: Result, c: Context) {
  if (!c.scramble || read().active !== c.session) return;
  const { solves, settings, series } = read();
  const row: Solve = {
    ...c,
    ...result,
    notes: '',
    id: uid(),
    date: Date.now(),
    ...(moves.length && result.source !== 'manual' ? { moves: [...moves] } : {}),
  };
  const next = series
    ? { ...series, index: series.mode === 'round' ? series.index + 1 : (series.index + 1) % series.list.length }
    : null;
  // Celebrate a new single only at save time, never on edits, undo or reload.
  const previous = solves.reduce(
    (best, s) => (s.session === c.session && s.drill === c.drill ? Math.min(best, single(s)) : best),
    Infinity,
  );
  const record = Number.isFinite(previous) && single(row) < previous ? { id: row.id, variation: variation++ % 3 } : undefined;
  change({ solves: [...solves, row], series: next });
  timer.phase = 'finished';
  update({ phase: 'finished', panel: null, record });
  tone(650);
  if (series) void scramble();
  else if (settings.auto) void scramble('next');
}
export function manual(raw: number, status: Result['status'], plus: number) {
  if (ui().panel !== 'Manual entry' || timer.active || external() || !ui().text) return;
  save({ raw, plus, status, source: 'manual', inspection: null, splits: [] }, context());
}
let frame = 0,
  metro = 0;
let alerts = 0;
function sync() {
  cancelAnimationFrame(frame);
  const prev = ui().phase;
  if (timer.phase !== prev) {
    update({ phase: timer.phase });
    if (timer.phase === 'ready') {
      navigator.vibrate?.(12);
      tone(880);
    }
    if (timer.phase === 'running' && read().settings.metronome)
      metro = window.setInterval(() => tone(1100), 60000 / read().settings.bpm);
  }
  if (!timer.active) {
    clearInterval(metro);
    attempt = undefined;
    return;
  }
  if (timer.phase === 'holding' || timer.inspecting)
    frame = requestAnimationFrame(() => {
      timer.update(performance.now());
      if (timer.inspecting) {
        const ms = performance.now() - timer.inspect!;
        if (ms >= 12000 && alerts < 2) {
          alerts = 2;
          tone(1200, '12 seconds');
        } else if (ms >= 8000 && !alerts) {
          alerts = 1;
          tone(850, '8 seconds');
        }
      }
      sync();
    });
}
const fingers = new Set<number>();
export function cancel() {
  fingers.clear();
  timer.cancel();
  sync();
}
export function split() {
  timer.split(performance.now());
  update({ splitCount: timer.splits.length });
}
function allowed(source: Source) {
  const { input } = read().settings;
  return (
    !ui().panel &&
    !external() &&
    !!ui().text &&
    input !== 'Manual' &&
    (source === 'keyboard' ? ['Automatic', 'Keyboard'].includes(input) : input !== 'Keyboard')
  );
}
function begin() {
  attempt = context();
  alerts = 0;
  moves = [];
  update({ splitCount: 0, message: '', record: undefined });
  unlock();
}
function down(t: number, source: Source) {
  if (!allowed(source)) return;
  const wasActive = timer.active;
  const result = timer.down(t, source, read().settings.hold, inspection());
  if (!wasActive && timer.active) begin();
  if (result && attempt) save(result, attempt);
  sync();
}
function up(t: number, source: Source) {
  if (!allowed(source)) return;
  timer.up(t, source);
  sync();
}
export function pointer(e: React.PointerEvent, pressed: boolean) {
  const source = e.pointerType === 'touch' ? 'touch' : 'mouse';
  const two = read().settings.input === 'Two hands';
  if (pressed) {
    if (e.button !== 0 || (two && source !== 'touch') || !allowed(source)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.add(e.pointerId);
    if (fingers.size === (two && timer.phase !== 'running' ? 2 : 1)) down(e.timeStamp, source);
  } else if (fingers.delete(e.pointerId) && (!two || fingers.size === 1)) {
    up(e.timeStamp, source);
  }
}
export function lostPointer(id: number) {
  if (fingers.has(id)) cancel();
}
let disconnect: (() => void) | undefined;
let request = 0;
export function detach() {
  request++;
  if (external()) cancel();
  disconnect?.();
  disconnect = undefined;
  update({ device: null, connection: '' });
}
export async function attach(kind: Device) {
  detach();
  const token = request;
  update({ device: kind, connection: 'Connecting…' });
  try {
    const dispose = await connect(kind, {
      status: (connection) => {
        if (token === request) update({ connection });
      },
      lost: () => {
        if (token === request) {
          detach();
          notify('Device disconnected');
        }
      },
      reset: () => {
        if (token === request && external()) cancel();
      },
      move: (m) => {
        if (token === request && timer.phase === 'running') moves.push(m);
      },
      start: () => {
        if (token !== request || kind === 'Smart cube' || ui().panel || !ui().text || timer.active || document.hidden) return;
        timer.external(performance.now(), kind);
        if (timer.active) {
          begin();
          sync();
        }
      },
      stop: (ms) => {
        if (token !== request || timer.source !== kind || !attempt) return;
        const result = timer.finish(performance.now(), ms);
        if (result) save(result, attempt);
        sync();
      },
    });
    if (token !== request) dispose();
    else disconnect = dispose;
  } catch (e) {
    if (token === request) {
      detach();
      update({ connection: String(e) });
    }
  }
}
export function listen() {
  reset();
  const key = (e: KeyboardEvent) => {
    if (
      ui().panel ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      (e.target instanceof HTMLElement && e.target.matches('input,textarea,select,[contenteditable]'))
    )
      return;
    if (e.code === 'Space') {
      if (!timer.active && e.target instanceof HTMLElement && e.target.matches('button:focus-visible:not(.st-pad),a:focus-visible'))
        return;
      e.preventDefault();
      if (e.repeat || (e.type === 'keydown' && timer.active && timer.phase !== 'running' && timer.phase !== 'inspection')) return;
      if (e.type === 'keydown') {
        if (read().settings.input === 'Manual' && ui().text && !external()) open('Manual entry');
        else down(e.timeStamp, 'keyboard');
      } else up(e.timeStamp, 'keyboard');
    } else if (e.type === 'keydown' && !e.repeat) {
      if (e.key === 'Escape') cancel();
      if (e.key === 'Enter' && timer.phase === 'running') {
        e.preventDefault();
        split();
      }
      if (e.key === '?') open('Shortcuts');
    }
  };
  const visibility = () => {
    if (document.hidden) cancel();
  };
  const pagehide = () => {
    cancel();
    detach();
  };
  const release = () => {
    cancel();
    detach();
    quiet();
    generation++;
  };
  setGuard(() => timer.active || !!useDB.getState().error || !!useDB.getState().pending, release);
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', pagehide);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    release();
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('pagehide', pagehide);
    document.removeEventListener('visibilitychange', visibility);
  };
}
