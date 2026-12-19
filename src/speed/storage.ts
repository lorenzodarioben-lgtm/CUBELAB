import { create } from 'zustand';
import { empty } from './model';
import type { Data, Settings } from './model';

interface Store {
  data: Data;
  ready: boolean;
  error: string;
  undo: Data | null;
  pending: number;
}
export const useDB = create<Store>(() => ({ data: empty(), ready: false, error: '', undo: null, pending: 0 }));
let db: IDBDatabase;
let revision = 0;
let chain = Promise.resolve();
let loading: Promise<void> | undefined;
const stores = ['meta', 'solves'];
function fail(error: unknown) {
  useDB.setState({ error: 'Changes may be unsaved. Export a backup before reloading. ' + String(error), ready: true });
}
export function load() {
  return (loading ??= new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('cubelab.speed', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('meta');
      req.result.createObjectStore('solves', { keyPath: 'id' });
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject('Close other CUBELAB tabs.');
    req.onsuccess = () => {
      db = req.result;
      db.onversionchange = () => {
        db.close();
        fail('Database changed.');
      };
      const tx = db.transaction(stores);
      const meta = tx.objectStore('meta').get('studio');
      const solves = tx.objectStore('solves').getAll();
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        if (meta.result) {
          const { data, rev } = meta.result;
          if (data.version !== 1) {
            reject('Unknown data version.');
            return;
          }
          revision = rev;
          useDB.setState({ data: { ...data, solves: solves.result.sort((a, b) => a.date - b.date) } });
        } else if (solves.result.length) {
          reject('Missing session data.');
          return;
        }
        useDB.setState({ ready: true });
        resolve();
      };
    };
  }).catch(fail));
}
// Serialize writes and reject stale tabs. Metadata and changed solves commit together.
function write(previous: Data, next: Data) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    const meta = tx.objectStore('meta'),
      table = tx.objectStore('solves');
    const current = meta.get('studio');
    tx.oncomplete = () => {
      revision++;
      resolve();
    };
    tx.onabort = () => reject(tx.error ?? 'Data changed in another tab.');
    current.onsuccess = () => {
      if ((current.result?.rev ?? 0) !== revision) {
        tx.abort();
        return;
      }
      const { solves, ...data } = next;
      if (solves !== previous.solves) {
        const old = new Map(previous.solves.map((s) => [s.id, s]));
        for (const s of solves) {
          if (old.get(s.id) !== s) table.put(s);
          old.delete(s.id);
        }
        for (const id of old.keys()) table.delete(id);
      }
      meta.put({ data, rev: revision + 1 }, 'studio');
    };
  });
}
export const read = () => useDB.getState().data;
export function change(next: Partial<Data>, undoable = false) {
  const { data, undo } = useDB.getState();
  const updated = { ...data, ...next };
  useDB.setState((s) => ({
    data: updated,
    pending: s.pending + 1,
    undo: undoable ? data : next.solves || next.sessions || next.series !== undefined ? null : undo,
  }));
  chain = chain
    .then(async () => {
      if (!useDB.getState().error) await write(data, updated);
    })
    .catch(fail)
    .finally(() => useDB.setState((s) => ({ pending: s.pending - 1 })));
}
export const prefs = (settings: Partial<Settings>) => change({ settings: { ...read().settings, ...settings } });
export function restore() {
  const { undo } = useDB.getState();
  if (undo) change(undo);
}
