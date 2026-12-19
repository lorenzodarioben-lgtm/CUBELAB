export type Device = 'Bluetooth' | 'Stackmat' | 'Smart cube';
export interface Signals {
  start: () => void;
  reset: () => void;
  stop: (ms: number) => void;
  move: (turn: string) => void;
  status: (value: string) => void;
  lost: () => void;
}
export function packet(line: string) {
  const match = /^([ SILRCA])(\d[0-5]\d\d\d\d?)(.)$/.exec(line);
  if (!match) return;
  const [, header, digits, sum] = match;
  if (sum.charCodeAt(0) !== [...digits].reduce((n, x) => n + Number(x), 64)) return;
  const ms = Number(digits[0]) * 60000 + Number(digits.slice(1, 3)) * 1000 + Number(digits.slice(3).padEnd(3, '0'));
  return { header, ms };
}
// Stackmat audio carries 1200 baud, 8 data bits (LSB first), one stop bit.
// Lock polarity on idle and resynchronize on each falling start edge.
export function decoder(rate: number, receive: (line: string) => void) {
  const width = rate / 1200;
  let sign = 1,
    idle = 0,
    stable = 0,
    bit = -1,
    remaining = 0,
    byte = 0,
    line = '',
    peak = 0.01;
  return (samples: Float32Array) => {
    for (const x of samples) {
      peak = Math.max(0.003, peak * 0.9995, Math.abs(x));
      const next = Math.abs(x) > peak * 0.22 ? Math.sign(x) : sign;
      stable = next === sign ? stable + 1 : 0;
      sign = next;
      if (stable > width * 12) {
        idle = sign;
        line = '';
        bit = -1;
        continue;
      }
      if (!idle) continue;
      if (bit === -1) {
        if (sign !== idle) {
          bit = 0;
          remaining = width * 1.5;
          byte = 0;
        }
      } else if (--remaining <= 0) {
        remaining += width;
        if (bit < 8) {
          if (sign === idle) byte |= 1 << bit;
          bit++;
        } else {
          bit = -1;
          if (sign !== idle) {
            line = '';
            continue;
          }
          if (byte === 10 || byte === 13) {
            if (line) receive(line);
            line = '';
          } else line = (line + String.fromCharCode(byte)).slice(-8);
        }
      }
    }
  };
}
async function audio(s: Signals) {
  const context = new AudioContext();
  let stream: MediaStream | undefined;
  let watchdog = 0,
    live = false,
    running = false,
    zero = false;
  const close = () => {
    clearTimeout(watchdog);
    stream?.getTracks().forEach((t) => t.stop());
    void context.close();
  };
  try {
    await context.resume();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    stream.getAudioTracks()[0].onended = s.lost;
    const source = context.createMediaStreamSource(stream);
    const node = context.createScriptProcessor(1024, 1, 1);
    const consume = decoder(context.sampleRate, (line) => {
      const p = packet(line);
      if (!p) return;
      if (!live) {
        live = true;
        s.status('Stackmat signal connected');
      }
      clearTimeout(watchdog);
      watchdog = window.setTimeout(() => {
        s.lost();
      }, 1800);
      if (!p.ms) {
        if (running) s.reset();
        zero = true;
        running = false;
      } else if (p.header === 'S') {
        if (running) s.stop(p.ms);
        running = zero = false;
      } else if (zero && !running) {
        running = true;
        s.start();
      }
    });
    node.onaudioprocess = (e) => consume(e.inputBuffer.getChannelData(0));
    source.connect(node).connect(context.destination);
    s.status('Listening for Stackmat signal · reset timer to zero');
    return () => {
      node.onaudioprocess = null;
      source.disconnect();
      node.disconnect();
      close();
    };
  } catch (error) {
    close();
    throw error;
  }
}
export async function connect(kind: Device, s: Signals) {
  if (kind === 'Stackmat') return audio(s);
  const api = await import('cubing/bluetooth');
  if (kind === 'Smart cube') {
    const cube = await api.connectSmartPuzzle();
    cube.addAlgLeafListener((e) => s.move(e.latestAlgLeaf.toString()));
    cube.addEventListener('disconnect', s.lost);
    // Some BluetoothPuzzle implementations do not forward GATT disconnects.
    const gatt = (cube as unknown as { server?: { device?: EventTarget } }).server?.device;
    gatt?.addEventListener('gattserverdisconnected', s.lost);
    s.status(cube.name() ?? 'Smart cube connected');
    return () => {
      gatt?.removeEventListener('gattserverdisconnected', s.lost);
      cube.removeEventListener('disconnect', s.lost);
      cube.disconnect();
    };
  }
  const timer = await api.connectSmartTimer();
  const stop = (e: Event) => s.stop((e as CustomEvent<{ currentTime: number }>).detail.currentTime);
  timer.addEventListener('disconnect', s.lost);
  timer.addEventListener('start', s.start);
  timer.addEventListener('reset', s.reset);
  timer.addEventListener('stop', stop);
  s.status('Bluetooth timer connected');
  return () => {
    timer.removeEventListener('disconnect', s.lost);
    timer.removeEventListener('start', s.start);
    timer.removeEventListener('reset', s.reset);
    timer.removeEventListener('stop', stop);
    timer.stopPolling();
    timer.disconnect();
  };
}
