import { useMemo, useState } from 'react';
import { useDB } from './storage';
import { current, inspect, open } from './controller';
import { describe, format, rolling, score, single, summary, mean, rounded } from './stats';
import type { Solve } from './model';
const day = (ms: number) => {
  const d = new Date(ms);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
function Timeline({ rows, n, pb }: { rows: Solve[]; n: number; pb: boolean }) {
  const [index, select] = useState<number>();
  const data = useMemo(() => {
    const times = rows.map(single);
    let best = Infinity;
    const records: number[] = [];
    for (const t of times) {
      best = Math.min(best, t);
      records.push(best);
    }
    const overlay = rolling(rows, n).values;
    const min = times.reduce((x, y) => Math.min(x, y), Infinity);
    const max = times.reduce((x, y) => (isFinite(y) ? Math.max(x, y) : x), 0);
    const x = (i: number) => (times.length === 1 ? 320 : 12 + (i * 616) / (times.length - 1));
    const y = (v: number) => (max === min ? 97 : 178 - (160 * (v - min)) / (max - min));
    function path(values: (number | null)[]) {
      let valid = false,
        d = '';
      values.forEach((v, i) => {
        if (v === null || !isFinite(v)) {
          valid = false;
          return;
        }
        d += (valid ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2);
        valid = true;
      });
      return d;
    }
    return { x, y, max, min, times, records, overlay, line: path(times), trend: path(pb ? records : overlay) };
  }, [rows, n, pb]);
  if (!isFinite(data.min)) return <p>Finish a solve to plot the timeline.</p>;
  const i = Math.min(index ?? rows.length - 1, rows.length - 1);
  const point = (element: SVGSVGElement, x: number) =>
    Math.max(
      0,
      Math.min(
        rows.length - 1,
        Math.round(((((x - element.getBoundingClientRect().left) / element.clientWidth) * 640 - 12) / 616) * (rows.length - 1)),
      ),
    );
  const v = data.times[i];
  return (
    <div className="st-plot">
      <div>
        <small>{score(data.max)}</small>
        <small>{score(data.min)}</small>
      </div>
      <svg
        viewBox="0 0 640 200"
        role="slider"
        tabIndex={0}
        aria-label="Inspect solve"
        aria-valuemin={1}
        aria-valuemax={rows.length}
        aria-valuenow={i + 1}
        aria-valuetext={describe(rows[i])}
        onPointerMove={(e) => select(point(e.currentTarget, e.clientX))}
        onPointerDown={(e) => select(point(e.currentTarget, e.clientX))}
        onClick={(e) => inspect(rows[point(e.currentTarget, e.clientX)])}
        onKeyDown={(e) => {
          if (e.key === 'Enter') inspect(rows[i]);
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            select(Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1))));
          }
        }}
      >
        {[18, 58, 98, 138, 178].map((y) => (
          <path key={y} d={'M0 ' + y + 'H640'} stroke="var(--stroke)" />
        ))}
        <path d={data.line} stroke="var(--sub)" strokeWidth="1.5" fill="none" />
        {rows.length <= 200 &&
          data.times.map((v, i) => (
            <circle
              key={i}
              cx={data.x(i)}
              cy={isFinite(v) ? data.y(v) : 191}
              r="3"
              fill={isFinite(v) ? 'var(--sub)' : 'var(--fault)'}
            />
          ))}
        <path d={data.trend} stroke="var(--green)" strokeWidth="3" strokeLinejoin="round" fill="none" />
        <path d={'M' + data.x(i) + ' 0v200'} stroke="currentColor" strokeDasharray="4 4" />
        <circle cx={data.x(i)} cy={isFinite(v) ? data.y(v) : 191} r="6" fill="currentColor" />
      </svg>
      <button className="st-row" onClick={() => inspect(rows[i])} title={new Date(rows[i].date).toLocaleString()}>
        #{i + 1} · {describe(rows[i])}
        <span className="st-pb">
          {pb ? 'PB' : 'Ao' + n} {score(pb ? data.records[i] : data.overlay[i])}
        </span>
      </button>
    </div>
  );
}
function Bars({ bins, unit }: { bins: Map<string, Solve[]>; unit: 'mean' | 'count' }) {
  const rows = [...bins].map(([name, list]) => ({
    name,
    list,
    value: unit === 'mean' ? mean(list.map(single).filter(Number.isFinite)) : list.length,
  }));
  const max = rows.reduce((m, r) => Math.max(m, r.value ?? 0), 1);
  const [key, set] = useState('');
  return (
    <>
      {rows.map(({ name, list, value }) => (
        <div key={name}>
          <button className="st-bar" title={list.length + ' solves'} onClick={() => set(name === key ? '' : name)}>
            {name}
            <span>
              <i style={{ width: (100 * (value ?? 0)) / max + '%' }} />
            </span>
            {unit === 'count' ? value : format(value)}
          </button>
          {key === name && <Results rows={list} />}
        </div>
      ))}
    </>
  );
}
function Results({ rows }: { rows: Solve[] }) {
  const [limit, set] = useState(20);
  return (
    <div className="st-line">
      {rows.slice(-limit).map((r) => (
        <button key={r.id} title={new Date(r.date).toLocaleString()} onClick={() => inspect(r)}>
          {describe(r)}
        </button>
      ))}
      {rows.length > limit && <button onClick={() => set(limit + 30)}>More</button>}
    </div>
  );
}
function Chart({ rows, type }: { rows: Solve[]; type: string }) {
  const { data: d } = useDB();
  const n = d.settings.average;
  const [overlay, set] = useState(5);
  if (type === 'Timeline' || type === 'Records') {
    let best = Infinity;
    const records: Solve[] = [];
    for (const s of rows) {
      if (single(s) < best) {
        best = single(s);
        records.push(s);
      }
    }
    return (
      <>
        {type === 'Timeline' && (
          <label>
            Rolling overlay
            <select value={overlay} onChange={(e) => set(+e.target.value)}>
              {[...new Set([5, 12, 50, 100, n])].map((x) => (
                <option key={x} value={x}>
                  Ao{x}
                </option>
              ))}
            </select>
          </label>
        )}
        <Timeline rows={rows} n={overlay} pb={type === 'Records'} />
        {type === 'Records' && <Results rows={records} />}
      </>
    );
  }
  if (type === 'Distribution') {
    const { best, worst } = summary(rows);
    if (best === null || worst === null) return <p>No completed times to distribute.</p>;
    const bins = new Map<string, Solve[]>(),
      step = Math.max(10, Math.ceil((worst - best + 1) / 100) * 10);
    for (let i = 0; i < 10; i++) {
      const from = best + i * step;
      bins.set(
        format(from) + ' – ' + format(from + step - 10),
        rows.filter((r) => single(r) >= from && single(r) < from + step),
      );
      if (from + step > worst) break;
    }
    return <Bars bins={bins} unit="count" />;
  }
  if (type === 'Activity') {
    const grouped = MapByDay(rows);
    const end = new Date(rows.at(-1)!.date);
    end.setDate(end.getDate() + 6 - end.getDay());
    const peak = [...grouped.values()].reduce((x, y) => Math.max(x, y.length), 1);
    return (
      <>
        <p>Last 16 weeks through {day(end.getTime())}. Columns run Sunday to Saturday.</p>
        <div className="st-calendar">
          {Array.from({ length: 112 }, (_, i) => {
            const date = new Date(end);
            date.setDate(date.getDate() - 111 + i);
            const key = day(date.getTime()),
              items = grouped.get(key) ?? [],
              title = key + ' · ' + items.length + ' solves';
            return (
              <button
                key={key}
                title={title}
                aria-label={title}
                style={{ opacity: items.length ? 0.4 + (0.6 * items.length) / peak : 0.12 }}
                disabled={!items.length}
                onClick={() => inspect(items.at(-1)!)}
              />
            );
          })}
        </div>
        <Bars bins={grouped} unit="count" />
      </>
    );
  }
  const phases = new Map<string, number[]>();
  for (const r of rows)
    if (r.splits.length && r.status === 'OK') {
      const key = r.phases.join(' · ') || String(r.splits.length + 1) + ' phases';
      [...r.splits, r.raw].forEach((v, i) => {
        const name = key + ' / ' + (r.phases[i] || i + 1);
        if (!phases.has(name)) phases.set(name, []);
        phases.get(name)!.push(v - (r.splits[i - 1] ?? 0));
      });
    }
  return phases.size ? (
    <>
      {[...phases].map(([name, times]) => (
        <p className="st-row" key={name}>
          {name} · {times.length}× <b>{format(mean(times), 3)}</b>
        </p>
      ))}
      <Results rows={rows.filter((x) => x.splits.length > 0)} />
    </>
  ) : (
    <p>Use Split or Enter during a solve to compare phase times.</p>
  );
}
function Progress({ rows }: { rows: Solve[] }) {
  const n = Math.min(50, Math.floor(rows.length / 2));
  const first = mean(rows.slice(0, n).map(single))!,
    last = mean(rows.slice(-n).map(single))!;
  if (!isFinite(first) || !isFinite(last)) return <p>First and last {n} comparison unavailable because of a DNF or DNS.</p>;
  const diff = last - first;
  return (
    <p>
      First {n} mean {format(first)} · Last {n} mean {format(last)} ·{' '}
      <b className={diff < 0 ? 'st-pb' : ''}>
        {diff === 0 ? 'Unchanged' : format(Math.abs(diff)) + (diff < 0 ? ' faster' : ' slower')}
      </b>
    </p>
  );
}
function MapByDay(rows: Solve[]) {
  const bins = new Map<string, Solve[]>();
  for (const row of rows) {
    const key = day(row.date);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key)!.push(row);
  }
  return bins;
}
export function Analytics({ rows: all }: { rows: Solve[] }) {
  const d = useDB((s) => s.data),
    a = current();
  const [from, start] = useState(''),
    [to, end] = useState(''),
    [type, choose] = useState('Timeline');
  const rows = useMemo(() => all.filter((s) => (!from || day(s.date) >= from) && (!to || day(s.date) <= to)), [all, from, to]);
  const sizes = useMemo(
    () =>
      [...new Set([1, 3, 5, 12, 25, 50, 100, 500, 1000, d.settings.average])]
        .sort((a, b) => a - b)
        .map((n) => ({ n, ...rolling(rows, n) })),
    [rows, d.settings.average],
  );
  const { avg, sd, median, worst, total } = summary(rows);
  const sessions = new Map<string, Solve[]>();
  const grouped = new Map<string, Solve[]>();
  for (const r of d.solves) {
    if (r.event !== a.event || r.drill !== (all[0]?.drill ?? '') || (from && day(r.date) < from) || (to && day(r.date) > to)) continue;
    if (!grouped.has(r.session)) grouped.set(r.session, []);
    grouped.get(r.session)!.push(r);
  }
  d.sessions
    .filter((s) => s.event === a.event)
    .forEach((s, i) => {
      const list = grouped.get(s.id) ?? [];
      if (list.length) sessions.set(i + 1 + ' · ' + s.name + ' (' + list.length + ')', list);
    });
  const show = (end: number, n: number) => (n === 1 ? inspect(rows[end]) : open('Average', '', rows.slice(end - n + 1, end + 1)));
  return (
    <>
      <div className="st-line">
        <label>
          From
          <input type="date" value={from} onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <div className="st-line">
        {['Timeline', 'Distribution', 'Records', 'Sessions', 'Activity', 'Splits'].map((t) => (
          <button key={t} aria-pressed={t === type} onClick={() => choose(t)}>
            {t}
          </button>
        ))}
      </div>
      {type === 'Sessions' ? (
        <>
          <p>Mean of finished solves by session for this event.</p>
          {!sessions.size && <p>No matching results.</p>}
          <Bars bins={sessions} unit="mean" />
        </>
      ) : rows.length ? (
        <Chart type={type} rows={rows} />
      ) : (
        <p>Complete a solve in this session or widen the date range to see your progress.</p>
      )}
      {rows.length > 0 && (
        <>
          <div className="st-measures">
            {Object.entries({
              Attempts: rows.length,
              DNF: ((100 * rows.filter((r) => r.status === 'DNF').length) / rows.length).toFixed(1) + '%',
              DNS: rows.filter((r) => r.status === 'DNS').length,
              Practice: format(total, 0),
              Mean: score(avg === null ? null : rounded(avg)),
              Median: format(median),
              Worst: score(worst),
              'Std. dev.': format(sd),
              Variation: avg && sd !== null ? ((sd / avg) * 100).toFixed(1) + '%' : '–',
            }).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          {rows.length >= 6 && <Progress rows={rows} />}
          <p>
            Session summaries use finished times. Variation is standard deviation divided by mean. Practice time includes timed DNFs.
          </p>
          <div className="st-table">
            <small>Measure</small>
            <small>Current</small>
            <small>Best</small>
          </div>
          {sizes.map(({ n, best, current, end }) => (
            <div className="st-table" key={n}>
              <span>{n === 1 ? 'Single' : n === 3 ? 'Mo3' : 'Ao' + n}</span>
              <button disabled={current === null} onClick={() => show(rows.length - 1, n)}>
                {score(current)}
              </button>
              <button disabled={best === null} onClick={() => show(end, n)}>
                {score(best)}
              </button>
            </div>
          ))}
          <p>
            Select a value to review its solves. Mo3 counts all attempts. Averages trim 5% from each end, rounded up. Remaining DNF or
            DNS results make the average DNF. Singles truncate at hundredths below 10 minutes and whole seconds thereafter.
          </p>
        </>
      )}
    </>
  );
}
