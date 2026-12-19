import { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { Alg } from 'cubing/alg';
import { batch, validate } from './scrambles';
import { change, prefs, useDB } from './storage';
import { current, open, reset, screen } from './controller';
import { events, roundSize, scoring, uid } from './model';
import type { Drill, Series, Solve } from './model';
import { format, mean, roundScore, score, single } from './stats';

import { cases } from './cases';
export function Training() {
  const d = useDB((s) => s.data),
    p = d.settings,
    a = current(),
    series = d.series;
  const [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [name, set] = useState(''),
    [alg, edit] = useState(''),
    [rounds, count] = useState(1);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [filter, pick] = useState('OLL');
  const start = (mode: Series['mode'], name: string, list: string[]) => {
    if (!mounted.current || current() !== a || screen.getState().panel !== 'Training') return;
    change({ series: { id: uid(), session: a.id, mode, name, list, index: 0 } });
    reset();
  };
  const size = roundSize(a.event);
  const practice = async () => {
    wait(true);
    warn('');
    try {
      start('round', scoring(a.event), await batch(a.event, rounds * size));
    } catch {
      warn('Could not prepare the round. Try again.');
    } finally {
      wait(false);
    }
  };
  const train = async (drill: Drill, save = false) => {
    try {
      const text = await validate('333', drill.alg);
      if (!mounted.current) return;
      if (save) {
        if ([...cases, ...d.drills].some((x) => x.name === drill.name)) throw Error('Choose a unique name.');
        change({ drills: [...d.drills, { ...drill, alg: text }] });
        pick('Mine');
        set('');
        edit('');
        warn('');
      } else start('case', drill.name, [new Alg(text).invert().toString()]);
    } catch (e) {
      warn(String(e));
    }
  };
  const records = d.solves.filter((s) => s.session === a.id);
  const past = new Map<string, Solve[]>();
  for (const r of records) {
    if (!r.round || r.round === series?.id) continue;
    const key = r.round + '-' + Math.floor(r.slot! / size);
    if (!past.has(key)) past.set(key, []);
    past.get(key)!.push(r);
  }
  return (
    <>
      {series && (
        <>
          <h3>{series.name}</h3>
          {series.mode === 'round' &&
            Array.from({ length: series.list.length / size }, (_, i) => {
              const rows = records.filter((s) => s.round === series.id && Math.floor(s.slot! / size) === i);
              return (
                <p key={i}>
                  Round {i + 1} · {rows.length}/{size} · {score(roundScore(rows))}
                </p>
              );
            })}
          <button
            onClick={() => {
              change({ series: null });
              reset();
            }}
          >
            Return to full solves
          </button>
        </>
      )}
      <h3>Competition practice · {events[a.event]}</h3>
      <p>Unofficial {scoring(a.event).toLowerCase()} with fixed scrambles. Inspection follows the event for keyboard and touch.</p>
      <div className="st-line">
        <select aria-label="Round count" value={rounds} onChange={(e) => count(+e.target.value)}>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n} round{n > 1 ? 's' : ''}
            </option>
          ))}
        </select>
        <button disabled={busy} onClick={() => void practice()}>
          {busy ? 'Preparing…' : 'Start competition'}
        </button>
      </div>
      {past.size > 0 && (
        <details>
          <summary>Past rounds · {past.size}</summary>
          {[...past].reverse().map(([id, rows]) => (
            <p key={id}>
              {new Date(rows[0].date).toLocaleString()} · {rows.length}/{size} · {score(roundScore(rows))}
            </p>
          ))}
        </details>
      )}
      <h3>Drills</h3>
      <div className="st-line">
        <button
          disabled={!screen.getState().text}
          onClick={() => start('sequence', 'Repeat · ' + screen.getState().text, [screen.getState().text])}
        >
          Repeat current scramble
        </button>
        <button onClick={() => open('Scrambles')}>Sequence builder</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {a.event === '333' ? (
        <>
          <p>Start from solved. Each setup reverses the listed solution. Repetitions are tracked separately from full solves.</p>
          <div className="st-line">
            {['OLL', 'PLL', 'F2L', 'Cross', 'Favorites', 'Mine'].map((t) => (
              <button key={t} aria-pressed={t === filter} onClick={() => pick(t)}>
                {t}
              </button>
            ))}
          </div>
          {[...cases, ...d.drills]
            .filter((c) =>
              filter === 'Mine'
                ? d.drills.includes(c)
                : filter === 'Favorites'
                  ? d.favorites.includes(c.name)
                  : c.name.startsWith(filter + ' ·'),
            )
            .map((c) => {
              const favorite = d.favorites.includes(c.name),
                rows = records.filter((s) => s.drill === c.name);
              return (
                <div key={c.name} className="st-case">
                  <button
                    title={'Favorite ' + c.name}
                    aria-pressed={favorite}
                    onClick={() =>
                      change({ favorites: favorite ? d.favorites.filter((f) => f !== c.name) : [...d.favorites, c.name] })
                    }
                  >
                    <Star />
                  </button>
                  <button onClick={() => void train(c)}>
                    <b>{c.name}</b>
                    <code>{c.alg}</code>
                    <small>
                      {rows.length} reps · Mean {format(mean(rows.map(single)))}
                      {rows.length > 0 && ' · Best ' + score(rows.reduce((v, r) => Math.min(v, single(r)), Infinity))}
                    </small>
                  </button>
                  {d.drills.includes(c) && (
                    <button
                      onClick={() =>
                        change({ drills: d.drills.filter((x) => x !== c), favorites: d.favorites.filter((x) => x !== c.name) }, true)
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          {filter === 'Favorites' && !d.favorites.length && <p>Use the star on a case to save it here.</p>}
          {filter === 'Mine' && (
            <>
              <input placeholder="Case name" value={name} onChange={(e) => set(e.target.value)} />
              <input placeholder="Solution algorithm" value={alg} onChange={(e) => edit(e.target.value)} />
              <button disabled={!name.trim() || !alg} onClick={() => void train({ name: name.trim(), alg }, true)}>
                Save algorithm
              </button>
            </>
          )}
        </>
      ) : (
        <p>Select 3×3 to practice algorithms.</p>
      )}
      <h3>Practice tools</h3>
      <label>
        Goal time in seconds
        <input
          type="number"
          step="0.01"
          min={0}
          value={p.goal / 1000 || ''}
          placeholder="Off"
          onChange={(e) => prefs({ goal: Math.max(0, Math.min(999999, +e.target.value)) * 1000 })}
        />
      </label>
      <label>
        Metronome during solves
        <input type="checkbox" checked={p.metronome} onChange={() => prefs({ metronome: !p.metronome })} />
      </label>
      <label>
        {p.bpm} BPM
        <input type="range" min="30" max="300" value={p.bpm} onChange={(e) => prefs({ bpm: +e.target.value })} />
      </label>
      <p>Mark each phase with Enter or Split. Stop normally for the last phase.</p>
      <div className="st-line">
        <button onClick={() => prefs({ phases: 'Cross, F2L, OLL, PLL' })}>CFOP</button>
        <button onClick={() => prefs({ phases: 'First block, Second block, CMLL, LSE' })}>Roux</button>
      </div>
      <label>
        Phase names
        <input value={p.phases} placeholder="Comma separated" onChange={(e) => prefs({ phases: e.target.value })} />
      </label>
    </>
  );
}
