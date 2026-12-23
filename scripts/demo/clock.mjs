/**
 * Runs in the page before the app does. Until `freeze()` everything behaves
 * normally; after it, time only moves when `step()` says so. Timers, animation
 * frames, CSS animations, event timestamps and the audio clock all follow, so
 * a recording is perfectly smooth however long each frame takes to capture.
 */
export function installClock({ audioSeconds }) {
  const real = {
    now: performance.now.bind(performance),
    raf: window.requestAnimationFrame.bind(window),
    caf: window.cancelAnimationFrame.bind(window),
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
    stamp: Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp').get,
  };
  const epoch = Date.now() - real.now();
  let frozen = false;
  let time = 0;
  let began = 0;
  let nextId = 1e9;
  const frames = new Map();
  const timers = new Map();
  const animations = new WeakSet();
  const contexts = [];

  const now = () => (frozen ? time : real.now());
  performance.now = now;
  Date.now = () => Math.round(epoch + now());
  Object.defineProperty(Event.prototype, 'timeStamp', {
    configurable: true,
    get() {
      return frozen ? time : real.stamp.call(this);
    },
  });
  window.requestAnimationFrame = (fn) => (frozen ? (frames.set(++nextId, fn), nextId) : real.raf(fn));
  window.cancelAnimationFrame = (id) => (frames.delete(id) ? undefined : real.caf(id));
  const timer = (every) => (fn, delay = 0, ...args) => {
    if (!frozen) return (every ? real.setInterval : real.setTimeout)(fn, delay, ...args);
    timers.set(++nextId, { at: time + Math.max(1, Number(delay) || 0), every: every ? Math.max(1, delay) : 0, run: () => fn(...args) });
    return nextId;
  };
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (id) => (timers.delete(id) ? undefined : real.clearTimeout(id));

  // Sounds are scheduled on an offline context that spans the scene and rendered at the end.
  window.AudioContext = function () {
    const ctx = new OfflineAudioContext(2, audioSeconds * 48000, 48000);
    Object.defineProperties(ctx, {
      currentTime: { get: () => (frozen ? (time - began) / 1000 : 0) },
      state: { get: () => 'running' },
      resume: { value: async () => undefined },
      close: { value: async () => undefined },
    });
    // `start()` without a time means now, which an offline context would take as the start of the scene.
    for (const create of ['createOscillator', 'createBufferSource']) {
      const make = ctx[create].bind(ctx);
      ctx[create] = () => {
        const node = make();
        const start = node.start.bind(node);
        node.start = (when = ctx.currentTime, ...rest) => start(when, ...rest);
        return node;
      };
    }
    contexts.push(ctx);
    return ctx;
  };

  const tick = () =>
    new Promise((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => resolve();
      port2.postMessage(0);
    });

  const advance = (dt) => {
    for (const a of document.getAnimations()) {
      if (!animations.has(a)) {
        animations.add(a);
        a.pause();
        if (dt) a.currentTime = 0;
        continue;
      }
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      const next = Number(a.currentTime ?? 0) + dt;
      if (next >= end) a.finish();
      else a.currentTime = next;
    }
  };

  window.__DEMO__ = {
    freeze() {
      time = began = real.now();
      frozen = true;
      advance(0);
      // One frame to hand over whatever was already waiting for a native frame.
      return new Promise((resolve) => real.raf(() => real.raf(() => resolve())));
    },
    async step(dt) {
      time += dt;
      for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at > time || !timers.has(id)) continue;
        if (t.every) t.at += t.every;
        else timers.delete(id);
        t.run();
      }
      const due = [...frames.values()];
      frames.clear();
      for (const fn of due) fn(time);
      for (let i = 0; i < 3; i++) await tick(); // React commits in between
      advance(dt);
    },
    /** 16-bit stereo PCM of the scene so far, as base64 (empty when silent). */
    async audio() {
      const length = Math.min(audioSeconds * 48000, Math.ceil(((time - began) / 1000) * 48000));
      const mix = new Float32Array(length * 2);
      for (const ctx of contexts) {
        const buffer = await ctx.startRendering();
        for (let c = 0; c < 2; c++) buffer.getChannelData(c).subarray(0, length).forEach((v, i) => (mix[i * 2 + c] += v));
      }
      const pcm = Int16Array.from(mix, (v) => Math.max(-1, Math.min(1, v)) * 32767);
      const bytes = new Uint8Array(pcm.buffer);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    },
  };
}
