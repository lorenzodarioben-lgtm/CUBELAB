/** Fills the Speed Timer with a plausible few weeks of practice (runs in the page; made-up times). */
export async function seedHistory() {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const day = 86400000;
  const today = Date.now();
  const moves = ['U', 'D', 'L', 'R', 'F', 'B'];
  const alg = () => {
    const list = [];
    while (list.length < 20) {
      const face = moves[Math.floor(random() * 6)];
      if (face !== list.at(-1)?.[0]) list.push(face + ['', "'", '2'][Math.floor(random() * 3)]);
    }
    return list.join(' ');
  };
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('cubelab.speed', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('meta');
      open.result.createObjectStore('solves', { keyPath: 'id' });
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const session = { event: '333', name: 'Practice', id: crypto.randomUUID() };
  const tx = db.transaction(['meta', 'solves'], 'readwrite');
  const total = 148;
  for (let i = 0; i < total; i++) {
    const progress = i / (total - 1);
    const spread = (random() + random() + random() - 1.5) * 2.1;
    const raw = Math.max(11620, (17.4 - 4.3 * Math.sqrt(progress) + spread) * 1000);
    const age = Math.floor((1 - progress) * 34);
    tx.objectStore('solves').put({
      id: crypto.randomUUID(), session: session.id, event: '333', scramble: alg(), raw: Math.round(raw), status: 'OK',
      plus: i % 31 === 17 ? 1 : 0, inspection: null, source: 'keyboard', splits: [], labels: '', notes: '', phases: [], drill: '',
      date: today - age * day - (total - i) * 60000,
    });
  }
  const settings = {
    hold: 300, input: 'Automatic', inspection: false, countdown: true, digits: 2, hide: false, size: 100, focus: true, sound: true,
    voice: false, alerts: true, volume: 50, average: 20, auto: true, diagram: true, orientation: '', notation: 100, light: false,
    goal: 0, bpm: 80, metronome: false, phases: '', labels: '',
  };
  tx.objectStore('meta').put({ data: { version: 1, active: session.id, sessions: [session], settings, drills: [], favorites: [], series: null }, rev: 1 }, 'studio');
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}
