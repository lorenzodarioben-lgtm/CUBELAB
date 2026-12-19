export const events = {
  '222': '2×2',
  '333': '3×3',
  '444': '4×4',
  '555': '5×5',
  '666': '6×6',
  '777': '7×7',
  '333oh': '3×3 One-Handed',
  '333bf': '3×3 Blindfolded',
  '444bf': '4×4 Blindfolded',
  '555bf': '5×5 Blindfolded',
  pyram: 'Pyraminx',
  minx: 'Megaminx',
  skewb: 'Skewb',
  sq1: 'Square-1',
  clock: 'Clock',
};
export type EventId = keyof typeof events;
export const blind = (id: EventId) => id.endsWith('bf');
export const scoring = (id: EventId) => (blind(id) ? 'Best of 3' : ['666', '777'].includes(id) ? 'Mean of 3' : 'Average of 5');
export const roundSize = (id: EventId) => (scoring(id) === 'Average of 5' ? 5 : 3);
export const sources = ['keyboard', 'mouse', 'touch', 'manual', 'Stackmat', 'Bluetooth', 'csTimer', 'Twisty Timer'] as const;
export type Source = (typeof sources)[number];
export interface Result {
  raw: number;
  status: 'OK' | 'DNF' | 'DNS';
  plus: number;
  inspection: number | null;
  source: Source;
  splits: number[];
}
export interface Solve extends Result {
  id: string;
  session: string;
  event: EventId;
  date: number;
  scramble: string;
  labels: string;
  notes: string;
  phases: string[];
  drill: string;
  moves?: string[];
  round?: string;
  slot?: number;
}
export interface Session {
  id: string;
  event: EventId;
  name: string;
}
export interface Drill {
  name: string;
  alg: string;
}
export interface Series {
  id: string;
  session: string;
  mode: 'round' | 'sequence' | 'case';
  name: string;
  list: string[];
  index: number;
}
export const defaults = {
  hold: 300,
  input: 'Automatic',
  inspection: false,
  countdown: true,
  digits: 2,
  hide: false,
  size: 100,
  focus: true,
  sound: true,
  voice: false,
  alerts: true,
  volume: 50,
  average: 20,
  auto: true,
  diagram: true,
  orientation: '',
  notation: 100,
  light: false,
  goal: 0,
  bpm: 80,
  metronome: false,
  phases: '',
  labels: '',
};
export type Settings = typeof defaults;
export interface Data {
  version: 1;
  active: string;
  sessions: Session[];
  solves: Solve[];
  settings: Settings;
  drills: Drill[];
  favorites: string[];
  series: Series | null;
}
export const uid = () => crypto.randomUUID();
export const session = (event: EventId, name = 'Session 1'): Session => ({ event, name, id: uid() });
export function empty(): Data {
  const first = session('333');
  return {
    version: 1,
    sessions: [first],
    active: first.id,
    settings: { ...defaults },
    solves: [],
    drills: [],
    favorites: [],
    series: null,
  };
}
export function transfer(d: Data, from: Session, to: Session, ids?: Set<string>): Data {
  if (from.event !== to.event || from.id === to.id) throw Error('Choose another session for this event.');
  const solves = d.solves.map((s) => (s.session === from.id && (!ids || ids.has(s.id)) ? { ...s, session: to.id } : s));
  return ids ? { ...d, solves } : { ...d, solves, active: to.id, series: null, sessions: d.sessions.filter((s) => s.id !== from.id) };
}
export function duplicate(d: Data, from: Session): Data {
  const copy = session(from.event, from.name + ' copy');
  const solves = d.solves.filter((s) => s.session === from.id).map((s) => ({ ...s, id: uid(), session: copy.id }));
  return {
    ...d,
    series: null,
    active: copy.id,
    sessions: [...d.sessions, copy],
    solves: [...d.solves, ...solves].sort((a, b) => a.date - b.date),
  };
}
