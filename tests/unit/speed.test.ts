import { expect, it, describe } from 'vitest';
import { Timer } from '../../src/speed/engine';
import { breakdown, format, parseTime, rolling, roundScore, single } from '../../src/speed/stats';
import { empty, duplicate, transfer, uid, session, events } from '../../src/speed/model';
import type { Solve, EventId } from '../../src/speed/model';
import { append, csv, parseBackup } from '../../src/speed/portability';
import { Deck, random, validate } from '../../src/speed/scrambles';
import { cases } from '../../src/speed/cases';
import { decoder, packet } from '../../src/speed/devices';
import { cube3x3x3 } from 'cubing/puzzles';
import { Alg } from 'cubing/alg';
import { guideMoves, instruction } from '../../src/speed/guide';
import { createSolvedState, applyMoves, stateFacelets } from '../../src/core/puzzle/cubeState';
import { patternFacelets } from '../../src/core/puzzle/kpattern';

it('matches guided physical turns to the independent net, including wide moves and preview rotations', async () => {
  const kp = await cube3x3x3.kpuzzle();
  for (const text of [
    "D F2 B2 R2 U' L",
    "Rw U2 Lw' Fw Bw2 Dw Uw'",
    "x y' z2 M E S' r u f2 d' b l2",
    await random('333'),
    await random('333bf'),
  ]) {
    const actual = applyMoves(createSolvedState(kp), guideMoves(text));
    expect(stateFacelets(actual), text).toBe(patternFacelets(kp.defaultPattern().applyAlg(text)));
  }
  expect(guideMoves("D F2 U'").map((m) => instruction(m).description)).toEqual([
    'Bottom face · clockwise',
    'Front face · half turn',
    'Top face · counterclockwise',
  ]);
});

const solve = (raw: number): Solve => ({
  id: uid(),
  raw: Number.isFinite(raw) ? raw : 0,
  session: 'a',
  event: '333',
  date: 1000,
  source: 'manual',
  inspection: null,
  plus: 0,
  status: isFinite(raw) ? 'OK' : 'DNF',
  notes: '',
  labels: '',
  splits: [],
  phases: [],
  scramble: 'R U',
  drill: '',
});
describe('physical inputs', () => {
  it.each([
    [14999.99, 0, 'OK'],
    [15000, 1, 'OK'],
    [16999.99, 1, 'OK'],
    [17000, 0, 'DNF'],
  ] as const)('inspection at %d ms', (ms, plus, status) => {
    const t = new Timer();
    t.down(0, 'keyboard', 300, true);
    t.up(100, 'keyboard');
    t.down(1000, 'keyboard', 300, true);
    t.up(1100, 'keyboard');
    expect(t.phase).toBe('inspection');
    t.down(ms - 200, 'keyboard', 300, true);
    t.up(ms + 100, 'keyboard');
    t.split(ms + 600);
    const result = t.down(ms + 1234.5, 'keyboard', 300, true)!;
    expect(result).toMatchObject({ status, plus, raw: 1134.5, splits: [500], inspection: ms });
    expect(t.down(ms + 1235, 'keyboard', 300, true)).toBeUndefined();
    expect(t.phase).toBe('finished');
  });
  it('ignores mismatched input, repeat and cancelled edges', () => {
    const t = new Timer();
    t.down(0, 'touch', 300, false);
    t.up(299, 'touch');
    expect(t.active).toBe(false);
    t.down(400, 'mouse', 0, false);
    t.cancel();
    t.up(450, 'mouse');
    expect(t.phase).toBe('cancelled');
    t.down(500, 'touch', 300, false);
    t.down(600, 'touch', 300, false);
    t.up(800, 'touch');
    expect(t.phase).toBe('running');
    expect(t.down(1000, 'mouse', 0, false)).toBeUndefined();
    expect(t.down(2000, 'touch', 0, false)?.raw).toBe(1200);
    t.external(3000, 'Bluetooth');
    expect(t.finish(3100, 0)).toBeUndefined();
    expect(t.finish(4200, 1123)?.raw).toBe(1123);
    expect(t.finish(4300, 1123)).toBeUndefined();
  });
  it('decodes simulated 1200 baud Stackmat packets in both polarities and rejects bad checksums', () => {
    const line = 'S012345O';
    expect(packet(line)).toEqual({ ms: 12345, header: 'S' });
    expect(packet('S012345X')).toBeUndefined();
    for (const polarity of [-1, 1]) {
      const lines: string[] = [];
      const push = decoder(48000, (s) => lines.push(s));
      const bits = [
        ...Array(20).fill(1),
        ...[...(line + '\r\n')].flatMap((x) => [0, ...Array.from({ length: 8 }, (_, i) => (x.charCodeAt(0) >> i) & 1), 1]),
      ];
      for (const b of bits) push(new Float32Array(40).fill(polarity * (b ? 1 : -1)));
      expect(lines).toEqual([line]);
    }
  });
});
describe('scoring', () => {
  it('uses WCA-style truncation and distinct display precision', () => {
    expect(single({ ...solve(12349), plus: 2 })).toBe(16340);
    expect(single(solve(600999))).toBe(600000);
    expect(parseTime('1:01:01.999')).toBe(3661999);
    expect(format(3661999, 3)).toBe('1:01:01.999');
    expect(parseTime('2:65')).toBeNaN();
  });
  it('distinguishes incomplete windows, DNF, DNS and cumulative penalties', () => {
    const rows = [10000, 12000, 13000, 14000, Infinity].map(solve);
    expect(rolling(rows, 12).current).toBeNull();
    expect(rolling(rows, 5).current).toBe(13000);
    expect(rolling(rows, 3).current).toBe(Infinity);
    rows[1].status = 'DNS';
    expect(rolling(rows, 5).current).toBe(Infinity);
    expect(roundScore(rows.slice(0, 3).map((s) => ({ ...s, event: '333bf' })))).toBe(10000);
  });
  it('matches explicit trimming for rolling practice windows', () => {
    const rows = Array.from({ length: 1100 }, (_, i) => solve(i % 29 ? (((i * 131) % 20) + 10) * 999 : Infinity));
    for (const size of [3, 5, 12, 25, 50, 100, 500, 1000]) {
      const { values } = rolling(rows, size);
      for (let i = size; i <= rows.length; i += 19) expect(values[i - 1]).toBe(breakdown(rows.slice(i - size, i)).value);
    }
  });
});
describe('physical backups', () => {
  it('supports merge, move, duplicate, restore, duplicate prevention and CSV escaping', () => {
    const d = empty(),
      a = d.sessions[0],
      b = session('333', 'Next');
    d.sessions.push(b);
    d.solves = [{ ...solve(10000), session: a.id, notes: '=1,"x"' }];
    const next = duplicate(d, a);
    expect(next.solves[1].id).not.toBe(d.solves[0].id);
    expect(transfer(d, a, b, new Set([d.solves[0].id])).solves[0].session).toBe(b.id);
    expect(transfer(d, a, b).sessions).toEqual([b]);
    expect(() => transfer(d, a, session('444'))).toThrow();
    expect(parseBackup(JSON.stringify(d))).toEqual(d);
    expect(append(d, d)).toEqual(d);
    expect(csv(d)).toContain('\'=1,""x""');
    for (const bad of [{ raw: -1 }, { session: 'wrong' }, { splits: [2000, 1000] }, { status: 'other' }, { event: '222' }]) {
      expect(() => parseBackup(JSON.stringify({ ...d, solves: [{ ...d.solves[0], ...bad }] }))).toThrow();
    }
  });
  it('recognizes external formats and preserves penalties', () => {
    const c = parseBackup(
      JSON.stringify({
        properties: { sessionData: '{"1":{"name":"A","opt":{"scrType":"222so"}}}' },
        session1: [[[2000, 15555, 7000, 3000], 'R U', 'test', 1700000000]],
      }),
    );
    expect(c.solves[0]).toMatchObject({ event: '222', plus: 1, splits: [3000, 7000], date: 1700000000000 });
    const tt = parseBackup(
      'Puzzle,Category,Time(millis),Date(millis),Scramble,Penalty,Comment\n"333";"Normal";"17555";"1700000000000";"R U";"1";"note"',
    );
    expect(tt.solves[0]).toMatchObject({ raw: 15555, plus: 1, notes: 'note' });
  });
});
describe('scrambles', () => {
  it('keeps pending generations event-local', async () => {
    let finish!: (t: string) => void;
    const late = new Deck(
      '222',
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const next = late.next();
    const live = new Deck('333', async () => 'R U');
    await live.next();
    finish('F U');
    await next;
    expect(live.current).toBe('R U');
    expect(late.current).toBe('F U');
  });
  it('validates all supported generated scrambles with the corresponding puzzle', async () => {
    for (const event of Object.keys(events) as EventId[]) {
      const text = await random(event);
      expect(await validate(event, text), event).toBeTruthy();
    }
    await expect(validate('333', "R R'")).rejects.toThrow();
    await expect(validate('sq1', '(2, 0) /')).rejects.toThrow();
    await expect(validate('333', 'invalid')).rejects.toThrow();
  }, 120000);
  it('every training setup is nontrivial and undone by its solution', async () => {
    const puzzle = await cube3x3x3.kpuzzle(),
      initial = puzzle.defaultPattern();
    for (const c of cases) {
      const alg = await validate('333', c.alg);
      const setup = initial.applyAlg(new Alg(alg).invert());
      expect(setup.applyAlg(alg).isIdentical(initial)).toBe(true);
      if (c.name.startsWith('PLL') || c.name.startsWith('OLL')) {
        for (const orbit of ['EDGES', 'CORNERS']) {
          const { pieces, orientation } = setup.patternData[orbit];
          expect(pieces.slice(4), c.name).toEqual(initial.patternData[orbit].pieces.slice(4));
          expect(
            orientation.slice(c.name.startsWith('PLL') ? 0 : 4).every((x) => x === 0),
            c.name,
          ).toBe(true);
        }
      }
    }
  });
});
