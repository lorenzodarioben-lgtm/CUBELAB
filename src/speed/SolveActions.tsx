import { Copy, NotebookPen, Trash2 } from 'lucide-react';
import { copy, inspect, open, timer } from './controller';
import type { Solve } from './model';
import { describe } from './stats';
import { change, read } from './storage';

export function Penalties({ row, sheet = false }: { row: Solve; sheet?: boolean }) {
  const update = (plus: number, status: Solve['status']) => {
    if (timer.active) return;
    change({ solves: read().solves.map((s) => (s.id === row.id ? { ...s, plus, status } : s)) }, true);
    if (sheet) open(null);
  };
  const dnf = row.status === 'DNF';
  return (
    <>
      <button title="Add two seconds" disabled={row.plus >= 999} onClick={() => update(row.plus + 1, 'OK')}>
        +2
      </button>
      <button title={dnf ? 'Clear DNF' : 'Mark DNF'} onClick={() => update(0, dnf ? 'OK' : 'DNF')}>
        {dnf ? 'OK' : 'DNF'}
      </button>
    </>
  );
}

export function SolveActions({ row, sheet = false }: { row: Solve; sheet?: boolean }) {
  const remove = () => {
    if (timer.active) return;
    change({ solves: read().solves.filter((s) => s.id !== row.id) }, true);
    if (sheet) open(null);
  };
  return (
    <div className={sheet ? 'st-action-row' : 'st-quick'} role="group" aria-label={'Actions for ' + describe(row)}>
      <button title="Delete solve" className="st-trash" onClick={remove}>
        <Trash2 />
        {sheet && 'Delete'}
      </button>
      <Penalties row={row} sheet={sheet} />
      <button title="Edit solve" onClick={() => inspect(row)}>
        <NotebookPen />
        {sheet && 'Edit'}
      </button>
      <button title="Copy solve" onClick={() => void copy(describe(row) + ' · ' + row.scramble)}>
        <Copy />
        {sheet && 'Copy'}
      </button>
    </div>
  );
}
