import type { Result, Source } from './model';

export type Phase = 'idle' | 'inspection' | 'holding' | 'ready' | 'running' | 'finished' | 'cancelled';
export const penalty = (ms: number) => (ms >= 17000 ? 'DNF' : ms >= 15000 ? '+2' : 'OK');

// Only input edges can start/finish an attempt. Frames can reveal readiness but never determine the result.
export class Timer {
  phase: Phase = 'idle';
  held = 0;
  start = 0;
  inspect: number | null = null;
  source: Source = 'keyboard';
  splits: number[] = [];
  private until = -Infinity;
  private hold = 0;
  get active() {
    return ['running', 'inspection', 'holding', 'ready'].includes(this.phase);
  }
  get inspecting() {
    return this.inspect !== null && this.active && this.phase !== 'running';
  }
  down(t: number, source: Source, hold: number, inspection: boolean): Result | undefined {
    if (!Number.isFinite(t) || t < this.until) return;
    if (this.phase === 'running') {
      if (source !== this.source) return;
      return this.finish(t, t - this.start);
    }
    if (this.active && (this.phase !== 'inspection' || this.inspect === null || this.source !== source)) return;
    this.source = source;
    this.held = t;
    if (this.phase !== 'inspection') {
      this.splits = [];
      this.inspect = null;
      if (inspection) {
        this.phase = 'inspection';
        return;
      }
    }
    this.hold = hold;
    this.phase = hold ? 'holding' : 'ready';
    return;
  }
  update(t: number) {
    if (this.phase === 'holding' && t - this.held >= this.hold) this.phase = 'ready';
  }
  up(t: number, source: Source) {
    if (source !== this.source || t < this.held) return;
    if (this.phase === 'inspection' && this.inspect === null) {
      this.inspect = t;
      return;
    }
    if (this.phase !== 'holding' && this.phase !== 'ready') return;
    if (t - this.held < this.hold) {
      this.phase = this.inspect === null ? 'cancelled' : 'inspection';
      return;
    }
    this.phase = 'running';
    this.start = t;
  }
  split(t: number) {
    if (this.phase === 'running' && t - this.start > (this.splits.at(-1) ?? 0)) this.splits.push(t - this.start);
  }
  external(t: number, source: 'Bluetooth' | 'Stackmat') {
    if (this.active || t < this.until) return;
    this.source = source;
    this.start = t;
    this.inspect = null;
    this.splits = [];
    this.phase = 'running';
  }
  finish(t: number, raw: number): Result | undefined {
    if (this.phase !== 'running' || !Number.isFinite(raw) || raw <= 0 || t < this.start) return;
    const inspection = this.inspect === null ? null : this.start - this.inspect;
    const p = penalty(inspection ?? 0);
    this.phase = 'finished';
    this.until = t + 160;
    return {
      raw,
      inspection,
      status: p === 'DNF' ? 'DNF' : 'OK',
      plus: p === '+2' ? 1 : 0,
      source: this.source,
      splits: this.splits.filter((x) => x < raw),
    };
  }
  cancel() {
    if (this.active) this.phase = 'cancelled';
    this.inspect = null;
    this.splits = [];
  }
}
