import { Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Copy, Trash2, X } from 'lucide-react';
import { current, screen, close, inspect, manual, reset, copy, open, deck } from './controller';
import { useDB, change, restore } from './storage';
import { duplicate, session, transfer, events, uid } from './model';
import type { Solve } from './model';
import { describe, format, parseTime, score, breakdown } from './stats';
import { Diagram } from './Diagram';
import { batch, validate, puzzleId } from './scrambles';
import { download } from './portability';
import { Analytics } from './Analytics';
import { Settings } from './Settings';
import { Training } from './Training';
import { SolveActions } from './SolveActions';

import CubeViewer from './CubeViewer';
import { warmPreview } from './preview';

export function Dialogs({ rows }: { rows: Solve[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { panel, message, previous, selected, group } = screen();
  const { data, undo } = useDB();
  const solve = data.solves.find((s) => s.id === selected);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const body = ref.current?.querySelector('article');
    if (body) {
      body.scrollTop = 0;
      body.querySelector<HTMLElement>('[data-focus]')?.focus();
    }
  }, [panel]);
  return (
    <dialog
      className={'st-sheet ' + (panel === 'Analytics' || panel === 'History' ? 'st-wide' : '')}
      aria-labelledby="st-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          {previous && (
            <button title="Go back" onClick={close}>
              <ArrowLeft />
            </button>
          )}
          <h2 id="st-title">{panel}</h2>
          {undo && (
            <button
              onClick={() => {
                restore();
                reset();
              }}
            >
              Undo
            </button>
          )}
          <button title="Close" onClick={() => open(null)}>
            <X />
          </button>
        </header>
        <article>
          {panel === 'Sessions' && <Sessions />}
          {panel === 'History' && <History />}
          {panel === 'Solve' && solve && <Editor row={solve} />}
          {panel === 'Solve actions' && solve && (
            <>
              <strong className="st-action-time">{describe(solve)}</strong>
              <SolveActions row={solve} sheet />
            </>
          )}
          {panel === 'Manual entry' && <Editor />}
          {panel === 'Average' && <Average rows={group} />}
          {panel === 'Scrambles' && <Scrambles />}
          {panel === 'Preview' && <Preview />}
          {panel === 'Follow scramble' && (
            <Suspense fallback={null}>
              <CubeViewer text={screen.getState().text} guide />
            </Suspense>
          )}
          {panel === 'Analytics' && <Analytics rows={rows} />}
          {panel === 'Training' && <Training />}
          {panel === 'Settings' && <Settings />}
          {panel === 'Shortcuts' && (
            <>
              <p>
                On the timer, hold Space and release when ready. Press Space again to stop. With inspection on, tap Space first to
                start inspection.
              </p>
              <p>Use Enter to mark a split during a solve. Escape cancels an attempt or closes a dialog. Press ? for shortcuts.</p>
              <p>
                On the timing surface, use the same input to start and stop. In two-hand mode, hold two fingers down, lift to start and
                tap to stop.
              </p>
              <p>Switching windows cancels an active attempt. All results are unofficial and stored in this browser.</p>
            </>
          )}
        </article>
        {message && <aside role="status">{message}</aside>}
      </div>
    </dialog>
  );
}
function Sessions() {
  const d = useDB((s) => s.data),
    active = current();
  const [name, set] = useState(''),
    [target, pick] = useState('');
  const counts = new Map<string, number>();
  for (const r of d.solves) counts.set(r.session, 1 + (counts.get(r.session) ?? 0));
  const others = d.sessions.filter((s) => s.event === active.event && s !== active);
  const select = (id: string) => {
    change({ active: id, series: null });
    reset();
  };
  return (
    <>
      <p>
        {events[active.event]} · {d.sessions.filter((s) => s.event === active.event).length} sessions
        {d.series ? ' · Switching ends the current practice set.' : ''}
      </p>
      {d.sessions
        .filter((s) => s.event === active.event)
        .map((s) => (
          <button className="st-row" key={s.id} aria-pressed={s === active} onClick={() => (s === active ? close() : select(s.id))}>
            {s.name}
            <small>{counts.get(s.id) ?? 0} solves</small>
          </button>
        ))}
      <h3>Manage {active.name}</h3>
      <input placeholder="Session name" aria-label="Session name" maxLength={80} value={name} onChange={(e) => set(e.target.value)} />
      <div className="st-line">
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() => {
            const s = session(active.event, name.trim());
            change({ sessions: [...d.sessions, s], active: s.id, series: null });
            reset();
          }}
        >
          Create
        </button>
        <button
          disabled={!name.trim()}
          onClick={() => {
            change({ sessions: d.sessions.map((s) => (s === active ? { ...s, name: name.trim() } : s)) }, true);
            set('');
          }}
        >
          Rename
        </button>
        <button
          onClick={() => {
            change(duplicate(d, active), true);
            reset();
          }}
        >
          Duplicate
        </button>
        <button
          className="danger"
          onClick={() => {
            if (!confirm('Delete ' + active.name + ' and all its solves?')) return;
            const replacement = others[0] ?? session(active.event);
            change(
              {
                sessions: others.length
                  ? d.sessions.filter((s) => s !== active)
                  : d.sessions.map((s) => (s === active ? replacement : s)),
                active: replacement.id,
                series: null,
                solves: d.solves.filter((r) => r.session !== active.id),
              },
              true,
            );
            reset();
          }}
        >
          Delete
        </button>
      </div>
      {others.length > 0 && (
        <div className="st-line">
          <select aria-label="Merge destination" value={target} onChange={(e) => pick(e.target.value)}>
            <option value="">Select destination</option>
            {others.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            disabled={!target}
            onClick={() => {
              if (confirm('Move all solves and remove this session?')) {
                change(transfer(d, active, others.find((s) => s.id === target)!), true);
                reset();
              }
            }}
          >
            Merge into
          </button>
        </div>
      )}
    </>
  );
}
function History() {
  const d = useDB((s) => s.data),
    a = current();
  const [query, search] = useState(''),
    [filter, set] = useState('All'),
    [order, reverse] = useState(true),
    [ids, pick] = useState(new Set<string>()),
    [limit, more] = useState(60),
    [target, move] = useState('');
  const list = d.solves.filter(
    (s) =>
      s.session === a.id &&
      [s.scramble, s.labels, s.notes, s.drill, s.source, describe(s)].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'All' ||
        (filter === 'Penalties'
          ? s.plus
          : filter === 'Training'
            ? s.drill
            : filter === 'Full solves'
              ? !s.drill
              : s.status === filter)),
  );
  if (order) list.reverse();
  const others = d.sessions.filter((s) => s !== a && s.event === a.event);
  return (
    <>
      <div className="st-line">
        <input
          type="search"
          placeholder="Search solves, notes or labels"
          aria-label="Search solves"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Filter" value={filter} onChange={(e) => set(e.target.value)}>
          {['All', 'Full solves', 'Training', 'OK', 'Penalties', 'DNF', 'DNS'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button onClick={() => reverse(!order)}>{order ? 'Newest' : 'Oldest'} first</button>
      </div>
      <div className="st-line">
        <button onClick={() => pick(ids.size ? new Set() : new Set(list.map((r) => r.id)))}>
          {ids.size ? 'Clear ' + ids.size : 'Select all · ' + list.length}
        </button>
        {ids.size > 0 && (
          <>
            {others.length > 0 && (
              <>
                <select aria-label="Move destination" onChange={(e) => move(e.target.value)} value={target}>
                  <option value="">Choose session</option>
                  {others.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!target}
                  onClick={() => {
                    change(transfer(d, a, others.find((s) => s.id === target)!, ids), true);
                    pick(new Set());
                  }}
                >
                  Move
                </button>
              </>
            )}
            <button
              className="danger"
              onClick={() => {
                change({ solves: d.solves.filter((r) => !ids.has(r.id)) }, true);
                pick(new Set());
              }}
            >
              Delete {ids.size}
            </button>
          </>
        )}
      </div>
      {!list.length && (
        <p>{d.solves.length ? 'No matching solves in this session.' : 'Your first time will appear here after you stop the timer.'}</p>
      )}
      {list.slice(0, limit).map((s) => (
        <div className="st-listing" key={s.id}>
          <input
            type="checkbox"
            aria-label={'Select ' + describe(s)}
            checked={ids.has(s.id)}
            onChange={() => {
              const next = new Set(ids);
              if (next.has(s.id)) next.delete(s.id);
              else next.add(s.id);
              pick(next);
            }}
          />
          <button className="st-history-time" onClick={() => inspect(s)}>
            <b>{describe(s)}</b>
            <small>{new Date(s.date).toLocaleString()}</small>
            <span>{[s.drill, s.notes, s.labels, s.scramble].filter(Boolean).join(' · ')}</span>
          </button>
          <button
            className="st-trash"
            title="Delete solve"
            onClick={() => {
              change({ solves: d.solves.filter((r) => r !== s) }, true);
              const next = new Set(ids);
              next.delete(s.id);
              pick(next);
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {list.length > limit && <button onClick={() => more(limit + 60)}>Show more</button>}
    </>
  );
}
function Editor({ row: r }: { row?: Solve }) {
  const d = useDB((s) => s.data);
  const [time, set] = useState(r ? format(r.raw, 3) : ''),
    [plus, add] = useState(r?.plus ?? 0),
    [status, mark] = useState<Solve['status']>(r?.status ?? 'OK');
  const [notes, note] = useState(r?.notes ?? ''),
    [labels, label] = useState(r?.labels ?? d.settings.labels);
  const raw = r && time === format(r.raw, 3) ? r.raw : !time && status !== 'OK' ? 0 : parseTime(time);
  const valid = Number.isFinite(raw) && (raw > 0 || status !== 'OK') && (!r?.splits.length || raw > r.splits.at(-1)!);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        if (!r) {
          manual(raw, status, plus);
          return;
        }
        change({ solves: d.solves.map((s) => (s === r ? { ...s, raw, plus, status, notes, labels } : s)) }, true);
        open(null);
      }}
    >
      {r && (
        <>
          <h3>
            {describe(r)} · {r.drill || events[r.event]}
          </h3>
          <p>
            {new Date(r.date).toLocaleString()} · {r.source} {r.inspection !== null ? ' · Inspection ' + format(r.inspection, 3) : ''}
          </p>
          <code>{r.scramble}</code>
          {r.splits.length > 0 && (
            <p>
              {[...r.splits, r.raw]
                .map((x, i) => (r.phases[i] || 'Phase ' + (i + 1)) + ' ' + format(x - (r.splits[i - 1] ?? 0), 3))
                .join(' · ')}
            </p>
          )}
          {!!r.moves?.length && (
            <code>
              {r.moves.length} recorded events · {r.moves.join(' ')}
            </code>
          )}
        </>
      )}
      <label>
        Raw time
        <input data-focus placeholder="12.34 or 1:23.456" value={time} onChange={(e) => set(e.target.value)} />
      </label>
      {!valid && time && <p>Enter a positive time after the last split.</p>}
      <div className="st-line">
        {(['OK', 'DNF', 'DNS'] as const).map((v) => (
          <button
            type="button"
            key={v}
            aria-pressed={v === status && (v !== 'OK' || !plus)}
            onClick={() => {
              mark(v);
              add(0);
            }}
          >
            {v}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={plus > 0}
          disabled={plus >= 999}
          onClick={() => {
            mark('OK');
            add(plus + 1);
          }}
        >
          +2 {plus ? '(+' + plus * 2 + ' total)' : ''}
        </button>
      </div>
      {r && (
        <>
          <label>
            Cube or method
            <input value={labels} onChange={(e) => label(e.target.value)} />
          </label>
          <label>
            Notes
            <textarea value={notes} onChange={(e) => note(e.target.value)} />
          </label>
        </>
      )}
      <div className="st-line">
        <button className="primary" disabled={!valid}>
          Save {r ? 'changes' : 'time'}
        </button>
        {r && (
          <>
            <button
              type="button"
              onClick={() => void copy(events[r.event] + ' · ' + describe(r) + '\n' + r.scramble + '\n' + r.notes)}
            >
              <Copy />
              Copy
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                change({ solves: d.solves.filter((s) => s !== r) }, true);
                open(null);
              }}
            >
              <Trash2 />
              Delete
            </button>
          </>
        )}
      </div>
    </form>
  );
}
function Average({ rows }: { rows: Solve[] }) {
  const { kept, value } = breakdown(rows);
  const title = (rows.length === 3 ? 'Mo' : 'Ao') + rows.length + ' · ' + score(value);
  return (
    <>
      <h3>{title}</h3>
      <button
        onClick={() =>
          void copy(
            title + '\n' + rows.map((s) => (kept.has(s) ? describe(s) : '(' + describe(s) + ')') + '  ' + s.scramble).join('\n'),
          )
        }
      >
        Copy breakdown
      </button>
      {rows.map((r, i) => (
        <button key={r.id} className="st-row" onClick={() => inspect(r)}>
          {i + 1} · {describe(r)} <small>{kept.has(r) ? 'Included' : 'Excluded'}</small>
        </button>
      ))}
    </>
  );
}
function Preview() {
  const [three, set] = useState(false);
  const text = screen((s) => s.text),
    orientation = useDB((s) => s.data.settings.orientation);
  const { event } = current();
  useEffect(() => {
    if (puzzleId(event) === '3x3x3') warmPreview();
  }, [event]);
  return (
    <>
      <code className="st-full-alg">{text}</code>
      {three && puzzleId(event) === '3x3x3' ? (
        <Suspense fallback={null}>
          <CubeViewer text={text} orientation={orientation} />
        </Suspense>
      ) : (
        <div className="st-large">
          <Diagram event={event} text={text} orientation={orientation} three={three} />
        </div>
      )}
      <div className="st-line">
        {!['sq1', 'clock'].includes(event) && <button onClick={() => set(!three)}>{three ? '2D net' : 'Interactive 3D'}</button>}
        {puzzleId(event) === '3x3x3' && <button onClick={() => open('Follow scramble')}>Follow scramble</button>}
        <button onClick={() => open('Scrambles')}>Scramble options</button>
        <button onClick={() => void copy(text)}>Copy</button>
      </div>
    </>
  );
}
function Scrambles() {
  const { event, id } = current();
  const [text, set] = useState(''),
    [count, num] = useState(5),
    [busy, wait] = useState(false),
    [error, warn] = useState('');
  const run = async (mode: 'batch' | 'custom' | 'drill') => {
    wait(true);
    warn('');
    try {
      if (mode === 'batch') {
        set((await batch(event, count)).map((x) => x.replace(/\n/g, ' ')).join('\n'));
        return;
      }
      const list = await Promise.all((mode === 'custom' ? [text] : text.trim().split(/\r?\n/)).map((x) => validate(event, x)));
      if (current().id !== id || screen.getState().panel !== 'Scrambles') return;
      if (mode === 'drill') {
        change({
          series: { id: uid(), name: 'Sequence ' + new Date().toLocaleString(), mode: 'sequence', session: id, list, index: 0 },
        });
        reset();
      } else {
        change({ series: null });
        deck().insert(list[0]);
        reset();
      }
    } catch (e) {
      warn('Check the notation for ' + events[event] + '. ' + String(e));
    } finally {
      wait(false);
    }
  };
  return (
    <>
      <p>
        Enter a custom scramble or generate a batch. Use one line per scramble for a repeating sequence. Starting a new one ends the
        current drill or round.
      </p>
      <textarea aria-label="Custom scramble" rows={6} value={text} onChange={(e) => set(e.target.value)} />
      <div className="st-line">
        <button className="primary" disabled={!text || busy} onClick={() => void run('custom')}>
          Use scramble
        </button>
        <button disabled={!text || busy} onClick={() => void run('drill')}>
          Repeat sequence
        </button>
      </div>
      <label>
        Batch size
        <input type="number" min="1" max="100" value={count} onChange={(e) => num(+e.target.value)} />
      </label>
      <div className="st-line">
        <button disabled={busy || !Number.isInteger(count) || count < 1 || count > 100} onClick={() => void run('batch')}>
          {busy ? 'Working…' : 'Generate batch'}
        </button>
        <button disabled={!text} onClick={() => download('scrambles.txt', text)}>
          Export text
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
