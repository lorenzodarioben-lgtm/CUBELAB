import { Alg } from 'cubing/alg';
import { puzzles } from 'cubing/puzzles';
import type { EventId } from './model';
import { patternFacelets } from '../core/puzzle/kpattern';
export const puzzleId = (event: EventId) =>
  (
    ({
      '222': '2x2x2',
      '333': '3x3x3',
      '444': '4x4x4',
      '555': '5x5x5',
      '666': '6x6x6',
      '777': '7x7x7',
      '333oh': '3x3x3',
      '333bf': '3x3x3',
      '444bf': '4x4x4',
      '555bf': '5x5x5',
      pyram: 'pyraminx',
      minx: 'megaminx',
      sq1: 'square1',
      clock: 'clock',
      skewb: 'skewb',
    }) as const
  )[event];
export async function validate(event: EventId, text: string) {
  if (!text.trim() || text.length > 4000 || text.includes('//') || /[[\]]/.test(text) || (event !== 'sq1' && /[()]/.test(text)))
    throw Error('Enter a flat sequence of puzzle moves.');
  if (event === 'sq1' && !/^(?:\s*(?:\(-?[0-6],\s*-?[0-6]\)|\/))+\s*$/.test(text)) throw Error('Invalid Square-1 notation.');
  const alg = new Alg(text);
  const k = await puzzles[puzzleId(event)].kpuzzle();
  const initial = k.defaultPattern();
  let pattern = initial;
  if (event === 'sq1') {
    for (const move of alg.expand().childAlgNodes()) {
      if (
        move.toString() === '/' &&
        [0, 6, 12, 18].some((i) => {
          const piece = pattern.patternData.WEDGES.pieces[i];
          return piece % 3 === (piece < 12 ? 1 : 2);
        })
      )
        throw Error('That slice would cut through a corner.');
      pattern = pattern.applyAlg(move.toString());
    }
  } else pattern = pattern.applyAlg(alg);
  if (pattern.isIdentical(initial) || (puzzleId(event) === '3x3x3' && patternFacelets(pattern).match(/^(?:(.)\1{8}){6}$/)))
    throw Error('That sequence leaves the puzzle solved.');
  return alg.toString();
}
export async function random(event: EventId) {
  const [{ randomScrambleForEvent }, { setSearchDebug }] = await Promise.all([import('cubing/scramble'), import('cubing/search')]);
  setSearchDebug({ logPerf: false });
  return (await randomScrambleForEvent(event)).toString();
}
export async function batch(event: EventId, n: number) {
  const list: string[] = [];
  for (let i = 0; i < n; i++) list.push(await random(event));
  return list;
}
export class Deck {
  private list: string[] = [];
  private cursor = -1;
  private pending?: Promise<string | null>;
  private advancing?: Promise<void>;
  private revision = 0;
  constructor(
    readonly event: EventId,
    private generate = random,
  ) {}
  get current() {
    return this.list[this.cursor];
  }
  get previous() {
    return this.cursor > 0;
  }
  back() {
    if (this.previous) {
      this.cursor--;
      this.revision++;
    }
  }
  insert(text: string) {
    this.revision++;
    this.list.splice(++this.cursor, 0, text);
    if (this.list.length > 100) {
      this.list.shift();
      this.cursor--;
    }
  }
  next() {
    return (this.advancing ??= this.advance().finally(() => {
      this.advancing = undefined;
    }));
  }
  private async advance() {
    const revision = this.revision;
    if (this.cursor < this.list.length - 1) {
      this.cursor++;
      return;
    }
    const text = await (this.pending ?? this.generate(this.event));
    this.pending = undefined;
    if (revision !== this.revision) return;
    if (!text) throw Error('Scramble failed');
    this.insert(text);
    this.pending = this.generate(this.event).catch(() => null);
  }
}
// Keep back/forward history across studio switches without retaining an unbounded number of sessions.
const decks = new Map<string, Deck>();
export function getDeck(id: string, event: EventId) {
  if (!decks.has(id) || decks.get(id)?.event !== event) {
    if (decks.size >= 20) decks.delete(decks.keys().next().value!);
    decks.set(id, new Deck(event));
  }
  return decks.get(id)!;
}
