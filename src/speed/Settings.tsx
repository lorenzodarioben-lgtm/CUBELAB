import { useRef, useState } from 'react';
import { blind, events } from './model';
import type { Data, Settings as Options } from './model';
import { attach, current, detach, open, reset, screen } from './controller';
import { prefs, useDB, change } from './storage';
import { append, csv, download, parseBackup } from './portability';
import { validate } from './scrambles';
import { tone, unlock } from './sound';
const categories = ['Timer', 'Inspection', 'Appearance', 'Audio', 'Devices', 'Data'];
export function Settings() {
  const {
    data: { settings: p },
    error,
  } = useDB();
  const [tab, set] = useState(error ? 'Data' : 'Timer');
  const { device, connection } = screen();
  const toggle = (key: keyof Options, label: string) => (
    <label>
      {label}
      <input type="checkbox" checked={!!p[key]} onChange={() => prefs({ [key]: !p[key] })} />
    </label>
  );
  const range = (key: keyof Options, label: string, min: number, max: number, step: number, unit: string) => (
    <label>
      {label} · {p[key]}
      {unit}
      <input type="range" min={min} max={max} step={step} value={Number(p[key])} onChange={(e) => prefs({ [key]: +e.target.value })} />
    </label>
  );
  return (
    <>
      <div className="st-line">
        {categories.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Timer' && (
        <>
          <label>
            Input
            <select value={p.input} onChange={(e) => prefs({ input: e.target.value })}>
              {['Automatic', 'Keyboard', 'Pointer', 'Two hands', 'Manual'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {range('hold', 'Hold to start', 0, 2000, 50, ' ms')}
          <p>Set hold to zero for an instant start on release. Automatic accepts Space, mouse and touch.</p>
          {toggle('auto', 'Advance scramble after solve')}
          {toggle('hide', 'Hide running time')}
          {toggle('focus', 'Dim distractions while solving')}
          <label>
            Default cube or method
            <input value={p.labels} onChange={(e) => prefs({ labels: e.target.value })} />
          </label>
          <label>
            Custom average size
            <input
              type="number"
              min={4}
              max={10000}
              defaultValue={p.average}
              onBlur={(e) => {
                if (e.target.checkValidity() && e.target.value) prefs({ average: +e.target.value });
                else e.target.value = String(p.average);
              }}
            />
          </label>
          <button onClick={() => open('Shortcuts')}>Keyboard shortcuts</button>
        </>
      )}
      {tab === 'Inspection' && (
        <>
          {toggle('inspection', '15-second inspection')}
          {toggle('countdown', 'Count down from 15')}
          {toggle('alerts', '8 and 12 second alerts')}
          {toggle('voice', 'Speak alerts when available')}
          <p>
            {blind(current().event) ? 'Inspection is off for blindfolded events. ' : ''}Tap to inspect, then hold and release to start.
            Starting at 15 seconds adds two seconds. At 17 seconds the result is DNF. Applies to on-screen and keyboard timing.
          </p>
        </>
      )}
      {tab === 'Appearance' && (
        <>
          {toggle('light', 'Light appearance')}
          <label>
            Precision
            <select value={p.digits} onChange={(e) => prefs({ digits: +e.target.value })}>
              <option value={2}>Centiseconds</option>
              <option value={3}>Milliseconds</option>
            </select>
          </label>
          {range('size', 'Timer size', 65, 135, 5, '%')}
          {range('notation', 'Notation size', 75, 140, 5, '%')}
          {toggle('diagram', 'Desktop puzzle diagram')}
          <label>
            Cube preview rotation
            <select value={p.orientation} onChange={(e) => prefs({ orientation: e.target.value })}>
              {['', 'x', 'x2', 'y', 'y2', "y'", 'z', 'z2'].map((x) => (
                <option key={x} value={x}>
                  {x || 'Standard'}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {tab === 'Audio' && (
        <>
          {toggle('sound', 'Sound')}
          {range('volume', 'Volume', 0, 100, 5, '%')}
          {toggle('alerts', 'Inspection alerts')}
          {toggle('voice', 'Speak alerts')}
          <button
            onClick={() => {
              unlock();
              tone(880, '8 seconds');
            }}
          >
            Test alert
          </button>
        </>
      )}
      {tab === 'Devices' && (
        <>
          <p>
            Hardware timers take over start and stop. Reset the device to zero, close settings and start on the device. Use a smart
            cube with the ordinary timer to record moves.
          </p>
          {connection && <p role="status">{connection}</p>}
          {device ? (
            <button onClick={detach}>Disconnect {device}</button>
          ) : (
            <>
              <button disabled={!navigator.mediaDevices?.getUserMedia || !window.AudioContext} onClick={() => void attach('Stackmat')}>
                Stackmat · default audio input
              </button>
              <button disabled={!('bluetooth' in navigator)} onClick={() => void attach('Bluetooth')}>
                GAN Bluetooth timer
              </button>
              <button disabled={!('bluetooth' in navigator)} onClick={() => void attach('Smart cube')}>
                Smart cube · cubing.js
              </button>
              {!('bluetooth' in navigator) && <p>Web Bluetooth is unavailable in this browser.</p>}
            </>
          )}
          <p>
            Experimental hardware support. Check readings against your device before practice. External timer inputs do not measure
            inspection.
          </p>
        </>
      )}
      {tab === 'Data' && <Backups />}
    </>
  );
}
function Backups() {
  const { data: d, error } = useDB(),
    a = current();
  const [draft, set] = useState<Data | null>(null),
    [problem, warn] = useState(''),
    [mode, choose] = useState('Append');
  const one = { ...d, sessions: [a], solves: d.solves.filter((s) => s.session === a.id) };
  const importId = useRef(0);
  const preview = async (file: File) => {
    const id = ++importId.current;
    warn('');
    set(null);
    try {
      const incoming = parseBackup(await file.text());
      if (incoming.series)
        for (const text of incoming.series.list) await validate(incoming.sessions.find((s) => s.id === incoming.active)!.event, text);
      for (const drill of incoming.drills) await validate('333', drill.alg);
      append(d, incoming);
      if (id === importId.current) set(incoming);
    } catch (e) {
      if (id === importId.current) warn(String(e));
    }
  };
  return (
    <>
      <p>{error || 'History and preferences are local to this browser. Export a backup before clearing site data.'}</p>
      <div className="st-line">
        <button className="primary" onClick={() => download('backup.json', JSON.stringify(d))}>
          Backup JSON
        </button>
        <button onClick={() => download('history.csv', csv(d))}>All CSV</button>
        <button onClick={() => download('session.json', JSON.stringify(one))}>Session JSON</button>
        <button onClick={() => download('session.csv', csv(one))}>Session CSV</button>
      </div>
      <h3>Import</h3>
      <p>CUBELAB JSON, csTimer session backups or Twisty Timer backup text. Only supported timed events can be imported.</p>
      <input
        aria-label="Import file"
        type="file"
        disabled={!!error}
        onChange={(e) => {
          if (e.target.files?.[0]) void preview(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {problem && <p role="alert">{problem}</p>}
      {draft && (
        <>
          <p>
            {draft.sessions.length} sessions · {draft.solves.length} solves ·{' '}
            {[...new Set(draft.sessions.map((s) => events[s.event]))].join(', ')}
          </p>
          <label>
            Import mode
            <select value={mode} onChange={(e) => choose(e.target.value)}>
              <option>Append</option>
              <option>Replace</option>
            </select>
          </label>
          <p>
            {mode === 'Append'
              ? String(append(d, draft).solves.length - d.solves.length) + ' new solves. Existing settings and drills stay in place.'
              : 'This replaces all timer sessions, solves, drills and preferences.'}
          </p>
          <button
            className="primary"
            onClick={() => {
              if (mode === 'Replace' && !confirm('Replace all local Speed Timer data?')) return;
              change(mode === 'Append' ? append(d, draft) : draft, true);
              reset();
            }}
          >
            Confirm import
          </button>
        </>
      )}
    </>
  );
}
