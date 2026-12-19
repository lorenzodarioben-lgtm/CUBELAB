import { Alg, Move as AlgMove } from 'cubing/alg';
import { parseMove, invertMove, formatMove } from '../core/puzzle/notation';
import type { Move } from '../core/puzzle/notation';

// A wide turn is two commuting layers. Show each separately so a beginner can copy both.
const inner: Record<string, string> = { R: "M'", L: 'M', U: "E'", D: 'E', F: 'S', B: "S'" };
export function guideMoves(text: string): Move[] {
  const moves: Move[] = [];
  for (const node of new Alg(text).childAlgNodes()) {
    if (!(node instanceof AlgMove)) continue;
    const turns = ((node.amount % 4) + 4) % 4;
    if (!turns) continue;
    const name = node.quantum.toString();
    const face = name[0].toUpperCase();
    const layers = /^(?:[urfdlb]|2?[URFDLB]w)$/.test(name) ? [name.at(-1) === 'w' ? name.at(-2)! : face] : null;
    if (layers) layers.push(inner[layers[0]]);
    for (const token of layers ?? [/^2[URFDLB]$/.test(name) ? inner[name[1]] : name]) {
      const base = parseMove(token);
      moves.push(turns === 3 ? invertMove(base) : turns === 2 ? parseMove(base.family + '2') : base);
    }
  }
  return moves;
}

const names = {
  R: 'Right face',
  L: 'Left face',
  U: 'Top face',
  D: 'Bottom face',
  F: 'Front face',
  B: 'Back face',
  M: 'Middle slice from the left',
  E: 'Middle slice from below',
  S: 'Middle slice from the front',
  x: 'Whole cube from the right',
  y: 'Whole cube from above',
  z: 'Whole cube from the front',
};
export function instruction(move: Move) {
  const dir = move.turns === 2 ? 'half turn' : move.turns === 1 ? 'clockwise' : 'counterclockwise';
  return { label: formatMove(move), description: names[move.family] + ' · ' + dir };
}
