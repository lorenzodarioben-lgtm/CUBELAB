import { events, defaults, empty, sources, uid } from './model';
import type { Data, EventId, Solve, Session } from './model';
import { describe } from './stats';

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid or unsupported backup. No data was changed.');
}
const str = (x: unknown): x is string => typeof x === 'string';
const id = (x: unknown) => str(x) && !!x.trim();
const strings = (x: unknown) => Array.isArray(x) && x.every(str);
const validMs = (x: number) => Number.isFinite(x) && x >= 0 && x < 1e12;
export function validateData(d: Data) {
  check(d.version === 1 && Array.isArray(d.sessions) && Array.isArray(d.solves) && Array.isArray(d.drills) && strings(d.favorites));
  const sessions = new Map<string, Session>();
  for (const s of d.sessions) {
    check(id(s.id) && id(s.name) && Object.hasOwn(events, s.event) && !sessions.has(s.id));
    sessions.set(s.id, s);
  }
  check(sessions.has(d.active));
  const ids = new Set<string>();
  for (const s of d.solves) {
    check(id(s.id) && !ids.has(s.id) && sessions.get(s.session)?.event === s.event && sessions.has(s.session));
    ids.add(s.id);
    check(
      ['OK', 'DNF', 'DNS'].includes(s.status) &&
        validMs(s.raw) &&
        (s.raw > 0 || s.status !== 'OK') &&
        Number.isSafeInteger(s.plus) &&
        s.plus >= 0 &&
        s.plus <= 999,
    );
    check(Number.isFinite(s.date) && s.date >= 0 && s.date < 8.64e15 && (s.inspection === null || validMs(s.inspection)));
    check(
      sources.includes(s.source) &&
        [s.notes, s.scramble, s.labels, s.drill].every(str) &&
        strings(s.phases) &&
        (!('moves' in s) || strings(s.moves)),
    );
    check(Array.isArray(s.splits) && s.splits.every((x, i) => validMs(x) && x > (s.splits[i - 1] ?? 0) && x < s.raw));
    check(s.round === undefined || (id(s.round) && Number.isInteger(s.slot) && s.slot! >= 0));
  }
  for (const a of d.drills) check(id(a.name) && id(a.alg));
  if (d.series !== null) {
    const a = d.series;
    check(
      id(a.id) &&
        a.session === d.active &&
        ['round', 'sequence', 'case'].includes(a.mode) &&
        id(a.name) &&
        strings(a.list) &&
        a.list.length &&
        a.list.every(id) &&
        Number.isInteger(a.index) &&
        a.index >= 0 &&
        a.index <= a.list.length,
    );
  }
  const p = d.settings;
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) check(typeof p[key] === typeof defaults[key]);
  check(
    ['Automatic', 'Keyboard', 'Pointer', 'Two hands', 'Manual'].includes(p.input) &&
      ['', 'x', 'x2', 'y', 'y2', "y'", 'z', 'z2'].includes(p.orientation),
  );
  for (const [v, min, max] of [
    [p.volume, 0, 100],
    [p.average, 4, 10000],
    [p.size, 65, 135],
    [p.notation, 75, 140],
    [p.bpm, 30, 300],
    [p.hold, 0, 2000],
    [p.digits, 2, 3],
  ])
    check(Number.isInteger(v) && v >= min && v <= max);
  check(validMs(p.goal));
  d.solves.sort((a, b) => a.date - b.date);
  return d;
}
const mapping: Record<string, EventId> = {
  '333ni': '333bf',
  '444bld': '444bf',
  '555bld': '555bf',
  '333bld': '333bf',
  '333oh': '333oh',
  '222so': '222',
  '444wca': '444',
  '555wca': '555',
  '666wca': '666',
  '777wca': '777',
  pyrso: 'pyram',
  pyr: 'pyram',
  skb: 'skewb',
  skbso: 'skewb',
  sqrs: 'sq1',
  clkwca: 'clock',
  megascramble: 'minx',
  mgmp: 'minx',
  mega: 'minx',
};
function eventId(name: string): EventId {
  if (Object.hasOwn(events, name)) return name as EventId;
  if (Object.hasOwn(mapping, name)) return mapping[name];
  throw Error('Unsupported event or practice type ' + name + '. Export standard timed events separately.');
}
function foreign(): Data {
  return { ...empty(), sessions: [] };
}
function external(
  s: Session,
  raw: number,
  penalty: number,
  date: number,
  scramble: string,
  notes: string,
  source: 'csTimer' | 'Twisty Timer',
  splits: number[] = [],
): Solve {
  check([-1, 0, 2000].includes(penalty));
  return {
    id: uid(),
    event: s.event,
    session: s.id,
    source,
    raw,
    plus: penalty === 2000 ? 1 : 0,
    status: penalty < 0 ? 'DNF' : 'OK',
    inspection: null,
    date,
    scramble,
    notes,
    labels: '',
    drill: '',
    phases: [],
    splits,
  };
}
function twisty(text: string) {
  const d = foreign();
  const lines = text.trim().split(/\r?\n/).slice(1);
  for (const line of lines) {
    const parts = line.match(/^"([^"]*)";"([^"]*)";"(\d+)";"(\d+)";"([^"]*)";"([012])";"(.*)"$/);
    check(parts);
    const [, type, name, time, date, scramble, p, note] = parts,
      event = eventId(type);
    let s = d.sessions.find((s) => s.event === event && s.name === name);
    if (!s) {
      s = { id: uid(), name, event };
      d.sessions.push(s);
    }
    const penalty = [0, 2000, -1][+p];
    d.solves.push(external(s, +time - (penalty === 2000 ? 2000 : 0), penalty, +date, scramble, note, 'Twisty Timer'));
  }
  return d;
}
function csTimer(obj: Record<string, unknown>) {
  const d = foreign();
  const props = obj.properties as { sessionData?: string };
  const meta = JSON.parse(props?.sessionData ?? '{}');
  for (const key of Object.keys(obj).filter((k) => /^session\d+$/.test(k))) {
    const info = meta[key.slice(7)];
    const rows = obj[key];
    check(Array.isArray(rows));
    if (!rows.length) continue;
    const s = { id: uid(), name: String(info?.name ?? key), event: eventId(info?.opt?.scrType ?? '333') };
    d.sessions.push(s);
    for (const row of rows) {
      check(Array.isArray(row) && Array.isArray(row[0]) && typeof row[3] === 'number');
      const [[penalty, raw, ...times], scramble, note, stamp] = row;
      d.solves.push(external(s, raw, penalty, stamp * 1000, scramble, note, 'csTimer', times.reverse()));
    }
  }
  return d;
}
export function parseBackup(text: string) {
  text = text.trim();
  const obj = text.startsWith('Puzzle,Category,Time(millis),') ? null : JSON.parse(text);
  if (obj && 'version' in obj) return validateData(obj as Data);
  const d = obj ? csTimer(obj) : twisty(text);
  check(d.solves.length);
  d.active = d.sessions[0].id;
  return validateData(d);
}
const signature = (s: Solve) => JSON.stringify([s.event, s.date, s.raw, s.scramble]);
export function append(current: Data, incoming: Data) {
  const ids = new Set(current.solves.map((s) => s.id)),
    seen = new Set(current.solves.map(signature));
  const sessions = [...current.sessions],
    solves = [...current.solves];
  const target = new Map<string, string>();
  for (const session of incoming.sessions) {
    const same = sessions.find((s) => s.id === session.id);
    check(!same || same.event === session.event);
    target.set(session.id, same?.id ?? session.id);
  }
  for (const s of incoming.solves) {
    const key = signature(s);
    if (ids.has(s.id) || seen.has(key)) continue;
    solves.push({ ...s, session: target.get(s.session)! });
    ids.add(s.id);
    seen.add(key);
  }
  const active = new Set(solves.map((s) => s.session));
  for (const session of incoming.sessions)
    if (active.has(session.id) && !sessions.some((s) => s.id === session.id)) sessions.push(session);
  return { ...current, sessions, solves: solves.sort((a, b) => a.date - b.date) };
}
export function csv(d: Data) {
  const names = new Map(d.sessions.map((s) => [s.id, s.name]));
  const rows = [
    [
      'ID',
      'Event',
      'Session',
      'UTC',
      'Raw ms',
      'Status',
      'Plus seconds',
      'Result',
      'Inspection ms',
      'Source',
      'Scramble',
      'Notes',
      'Labels',
      'Drill',
      'Splits ms',
      'Phases',
      'Moves',
      'Round',
      'Slot',
    ],
    ...d.solves.map((s) => [
      s.id,
      s.event,
      names.get(s.session),
      new Date(s.date).toISOString(),
      s.raw,
      s.status,
      s.plus * 2,
      describe(s),
      s.inspection,
      s.source,
      s.scramble,
      s.notes,
      s.labels,
      s.drill,
      s.splits.join('|'),
      s.phases.join('|'),
      s.moves?.join(' '),
      s.round,
      s.slot,
    ]),
  ];
  return rows
    .map((row) =>
      row
        .map((v) => {
          const value = String(v ?? '');
          return '"' + (/^[\s]*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}
export function download(name: string, content: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  a.download = 'CUBELAB-' + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
