import type { Solve, Result } from './model';
import { blind, roundSize } from './model';

export const effective = (s: Result) => (s.status === 'OK' ? s.raw + s.plus * 2000 : Infinity);
export const single = (s: Result) => {
  const t = effective(s),
    unit = t >= 600000 ? 1000 : 10;
  return Math.floor(t / unit) * unit;
};
export function format(ms: number | null | undefined, digits = 2) {
  if (ms == null) return '–';
  if (!Number.isFinite(ms)) return 'DNF';
  const n = Math.floor(ms),
    sec = Math.floor(n / 1000),
    min = Math.floor(sec / 60),
    hr = Math.floor(min / 60);
  const pad = (x: number) => String(x).padStart(2, '0');
  return (
    (hr ? hr + ':' + pad(min % 60) + ':' : min ? min + ':' : '') +
    (min ? pad(sec % 60) : sec) +
    (digits
      ? '.' +
        String(n % 1000)
          .padStart(3, '0')
          .slice(0, digits)
      : '')
  );
}
export function parseTime(value: string) {
  if (!/^\d{1,6}(:[0-5]?\d){0,2}(\.\d{1,3})?$/.test(value.trim())) return NaN;
  const ms = Math.round(value.split(':').reduce((acc, v) => acc * 60 + Number(v), 0) * 1000);
  return ms > 0 && ms < 1e12 ? ms : NaN;
}
export const score = (t: number | null | undefined) => format(t, t && t >= 600000 ? 0 : 2);
export const describe = (s: Result) => (s.status === 'OK' ? score(single(s)) + (s.plus ? ' (+' + s.plus * 2 + ')' : '') : s.status);
export const trim = (n: number) => (n <= 3 ? 0 : Math.ceil(n * 0.05));
export const mean = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null);
export function rounded(t: number) {
  const unit = t >= 600000 ? 1000 : 10;
  return Math.round(t / unit) * unit;
}
export function breakdown(rows: Solve[]) {
  const order = rows.slice().sort((a, b) => single(a) - single(b));
  const k = trim(rows.length);
  const kept = order.slice(k, order.length - k);
  return { kept: new Set(kept), value: rounded(mean(kept.map(single)) ?? Infinity) };
}
export function roundScore(rows: Solve[]) {
  if (!rows.length || rows.length !== roundSize(rows[0].event) || rows.every((r) => r.status === 'DNS')) return null;
  return blind(rows[0].event) ? Math.min(...rows.map(single)) : breakdown(rows).value;
}
// Maintain a sorted window with binary insertion. Sum only the retained range via tail subtraction.
export function rolling(rows: Solve[], n: number) {
  const window: number[] = [],
    values: (number | null)[] = [];
  const times = rows.map(single),
    k = trim(n);
  let best: number | null = null,
    end = -1,
    total = 0;
  const index = (v: number) => {
    let lo = 0,
      hi = window.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (window[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  times.forEach((v, i) => {
    if (i >= n) {
      const old = times[i - n];
      window.splice(index(old), 1);
      if (isFinite(old)) total -= old;
    }
    window.splice(index(v), 0, v);
    if (isFinite(v)) total += v;
    if (i + 1 < n) {
      values.push(null);
      return;
    }
    let sum = total;
    for (let j = 0; j < k; j++) {
      const high = window[n - 1 - j];
      sum -= window[j] + (isFinite(high) ? high : 0);
    }
    const result = isFinite(window[n - k - 1]) ? rounded(sum / (n - 2 * k)) : Infinity;
    if (best === null || result < best) {
      best = result;
      end = i;
    }
    values.push(result);
  });
  return { values, best, end, current: values.at(-1) ?? null };
}
export function summary(rows: Solve[]) {
  const sorted = rows
    .map(single)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const avg = mean(sorted),
    n = sorted.length;
  const sd = avg === null ? null : Math.sqrt(mean(sorted.map((x) => (x - avg) ** 2))!);
  const median = n ? (sorted[n >> 1] + sorted[(n - 1) >> 1]) / 2 : null;
  return { avg, sd, median, best: sorted[0] ?? null, worst: sorted.at(-1) ?? null, total: rows.reduce((a, s) => a + s.raw, 0) };
}
