/** Cuts the recorded scenes together on a canvas and encodes them (runs in the browser). */
const W = 1920;
const H = 1080;
const FPS = 60;
const RATE = 48000;
const { plan, sharp, quantizer, every } = await (await fetch('/plan.json')).json();
const canvas = document.getElementById('film');
canvas.width = Math.round(W * sharp);
canvas.height = Math.round(H * sharp);
const ctx = canvas.getContext('2d', { alpha: false });
await Promise.all([document.fonts.load('600 30px FilmSans'), document.fonts.load('60px FilmSerif')]);

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
const out = (v) => 1 - (1 - clamp(v)) ** 3;

// Lay the scenes out on the timeline; each one overlaps the end of the one before by its fade.
let end = 0;
for (const scene of plan) {
  scene.start = end - scene.fade;
  scene.frames = scene.main.frames.length;
  end = scene.start + scene.frames;
}
const total = end;

/** Fetches a recorded file, trying again if the connection drops partway through a long encode. */
async function get(path) {
  for (let tries = 1; ; tries++) {
    try {
      const response = await fetch(path, { cache: 'no-store' });
      return response.ok ? await response.blob() : null;
    } catch (error) {
      if (tries === 5) throw error;
      await new Promise((r) => setTimeout(r, 200 * tries));
    }
  }
}

const images = new Map();
function load(name, frame) {
  const key = `${name}/${String(Math.floor(frame / every)).padStart(5, '0')}`;
  if (!images.has(key)) {
    images.set(key, get(`/frames/${key}.jpg`).then((b) => b && createImageBitmap(b)));
    if (images.size > 28) {
      const [old, image] = images.entries().next().value;
      images.delete(old);
      void image.then((i) => i?.close());
    }
  }
  return images.get(key);
}

function backdrop() {
  ctx.fillStyle = '#0b0b0c';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.62);
  glow.addColorStop(0, '#19191b');
  glow.addColorStop(1, '#0b0b0c');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
}

function text(value, x, y, font, colour, alpha, { align = 'left', spacing = '0px' } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.letterSpacing = spacing;
  ctx.fillText(value, x, y);
  ctx.restore();
}

function wrap(value, font, width) {
  ctx.font = font;
  const lines = [''];
  for (const word of value.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (ctx.measureText(next).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function panel(image, x, y, w, h, radius, bezel = 0) {
  ctx.save();
  ctx.shadowColor = '#000c';
  ctx.shadowBlur = 60 * sharp;
  ctx.shadowOffsetY = 18 * sharp;
  ctx.fillStyle = bezel ? '#1d1d20' : '#0c0c0d';
  ctx.beginPath();
  ctx.roundRect(x - bezel, y - bezel, w + bezel * 2, h + bezel * 2, radius + bezel);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  if (image) ctx.drawImage(image, x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = bezel ? '#ffffff2b' : '#ffffff1f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - bezel - 0.5, y - bezel - 0.5, w + bezel * 2 + 1, h + bezel * 2 + 1, radius + bezel);
  ctx.stroke();
}

/** Fades with `shown`, looking a few frames either side so it never pops. */
function presence(log, i, span = 9) {
  let n = 0;
  for (let k = -span; k <= span; k++) n += log.frames[Math.min(log.frames.length - 1, Math.max(0, i + k))].shown ? 1 : 0;
  return smooth(n / (span * 2 + 1));
}

function pointer(log, i, x0, y0, scale) {
  const f = log.frames[i];
  const alpha = presence(log, i);
  if (!alpha) return;
  let pressed = 0;
  for (let k = 0; k < 8; k++) pressed += log.frames[Math.max(0, i - k)].down ? 1 / 8 : 0;
  const x = x0 + f.x * scale;
  const y = y0 + f.y * scale;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (log.touch) {
    ctx.beginPath();
    ctx.arc(x, y, 25 - pressed * 5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.2 + pressed * 0.25})`;
    ctx.fill();
    ctx.strokeStyle = '#ffffffb0';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.translate(x, y);
    ctx.scale(1.55 - pressed * 0.16, 1.55 - pressed * 0.16);
    ctx.beginPath();
    for (const [px, py] of [[0, 0], [0, 17], [4.1, 13.4], [6.9, 19.8], [9.6, 18.6], [6.8, 12.4], [12.2, 12.2]]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.shadowColor = '#0009';
    ctx.shadowBlur = 6 * sharp;
    ctx.shadowOffsetY = 2 * sharp;
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111';
    ctx.stroke();
  }
  ctx.restore();
}

function keycaps(log, i, right, middle) {
  const label = log.frames[i].keys.at(-1);
  if (!label) return;
  let age = 0;
  while (age < 10 && i - age - 1 >= 0 && log.frames[i - age - 1].keys.at(-1) === label) age++;
  let left = 0;
  while (left < 10 && log.frames[i + left + 1]?.keys.length) left++;
  const alpha = out((age + 1) / 4) * clamp((left + 1) / 9);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = '600 27px FilmSans';
  const w = Math.max(62, ctx.measureText(label).width + 44);
  const sink = age < 5 ? 2 : 0;
  ctx.fillStyle = '#050506';
  ctx.beginPath();
  ctx.roundRect(right - w, middle - 27, w, 58, 13);
  ctx.fill();
  ctx.fillStyle = '#26262a';
  ctx.strokeStyle = '#ffffff3a';
  ctx.beginPath();
  ctx.roundRect(right - w, middle - 29 + sink, w, 55, 12);
  ctx.fill();
  ctx.stroke();
  text(label, right - w / 2, middle + 8 + sink, '600 27px FilmSans', '#f2efe8', 1, { align: 'center' });
  ctx.restore();
}

function captions(log, i, draw) {
  log.captions.forEach((c, n) => {
    const next = log.captions[n + 1]?.frame ?? Infinity;
    const alpha = smooth((i - c.frame) / 22) * (1 - smooth((i - next + 12) / 12));
    if (alpha > 0) draw(c, alpha, (1 - out((i - c.frame) / 30)) * 12);
  });
}

async function drawScene(scene, i, alpha) {
  const log = scene.main;
  const image = await load(scene.name, i);
  const beside = scene.beside && (await load(scene.beside.name, Math.min(i, scene.beside.log.frames.length - 1)));
  ctx.save();
  ctx.globalAlpha = alpha;
  if (log.layout === 'full') {
    // The cube sits right of centre; the title takes the room on the left.
    const shift = 330;
    if (image) {
      ctx.drawImage(image, 0, 0, 2, image.height, 0, 0, shift + 1, H);
      ctx.drawImage(image, shift, 0, W, H);
    }
    if (log.title) {
      const [title, line] = [log.title.title, log.title.text];
      const brand = title === 'CUBELAB';
      const a = smooth((i - 14) / 30);
      const rise = (1 - out((i - 14) / 48)) * 22;
      if (brand) text(title, 150, 540 + rise, '600 92px FilmSans', '#f2efe8', a, { spacing: '13px' });
      else wrap(title, '76px FilmSerif', 560).forEach((l, n, all) => text(l, 150, 530 + rise - (all.length - 1 - n) * 80, '76px FilmSerif', '#f2efe8', a));
      wrap(line, '400 32px FilmSans', 560).forEach((l, n) => text(l, 152, 602 + rise * 1.3 + n * 44, '400 32px FilmSans', '#b4b0a7', smooth((i - 26) / 30)));
    }
  } else if (log.layout === 'window') {
    backdrop();
    const [x, y, w, h] = [128, 34, 1664, 936];
    panel(image, x, y, w, h, 16);
    pointer(log, i, x, y, w / log.width);
    captions(log, i, (c, a, rise) => {
      ctx.font = '600 31px FilmSans';
      const width = ctx.measureText(c.title).width;
      text(c.title, x + 2, 1035 + rise, '600 31px FilmSans', '#f2efe8', a);
      text(c.text, x + 2 + width + 26, 1035 + rise, '400 25px FilmSans', '#a09c93', a);
    });
    keycaps(log, i, x + w, 1024);
  } else {
    backdrop();
    const h = 952;
    const w = (h * log.width) / log.height;
    const y = (H - h) / 2;
    const second = W - 150 - w;
    const first = second - w - 90;
    panel(image, first, y, w, h, 46, 11);
    pointer(log, i, first, y, w / log.width);
    if (beside) {
      const j = Math.min(i, scene.beside.log.frames.length - 1);
      panel(beside, second, y, w, h, 46, 11);
      pointer(scene.beside.log, j, second, y, w / log.width);
    }
    captions(log, i, (c, a, rise) => {
      wrap(c.title, '76px FilmSerif', 560).forEach((l, n, all) => text(l, 150, 530 + rise - (all.length - 1 - n) * 80, '76px FilmSerif', '#f2efe8', a));
      wrap(c.text, '400 30px FilmSans', 520).forEach((l, n) => text(l, 152, 600 + rise + n * 42, '400 30px FilmSans', '#b4b0a7', a));
    });
  }
  ctx.restore();
}

async function draw(frame) {
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0b0b0c';
  ctx.fillRect(0, 0, W, H);
  for (const scene of plan) {
    const i = frame - scene.start;
    if (i < 0 || i >= scene.frames) continue;
    await drawScene(scene, i, scene.fade ? smooth((i + 1) / scene.fade) : 1);
  }
  // Up from black, and back down to it.
  const veil = Math.max(1 - smooth(frame / 24), smooth((frame - total + 32) / 30));
  if (veil > 0) {
    ctx.globalAlpha = veil;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
  }
}

const base64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};
const collect = (samples) => (chunk) => {
  const bytes = new Uint8Array(chunk.byteLength);
  chunk.copyTo(bytes);
  samples.push({ data: base64(bytes), key: chunk.type === 'key' });
};

window.film = {
  total,
  scenes: plan.map((s) => ({ name: s.name, start: s.start, frames: s.frames })),
  async still(frame, width, type = 'image/png', quality = 1) {
    await draw(frame);
    const small = new OffscreenCanvas(width, Math.round((width * H) / W));
    const c = small.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(canvas, 0, 0, small.width, small.height);
    return base64(new Uint8Array(await (await small.convertToBlob({ type, quality })).arrayBuffer()));
  },
  async video(from, to) {
    const samples = [];
    let info;
    const config = { codec: 'avc1.640033', width: canvas.width, height: canvas.height, framerate: FPS, hardwareAcceleration: 'prefer-hardware', bitrateMode: 'quantizer', latencyMode: 'quality', avc: { format: 'avc' } };
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig) info ??= meta.decoderConfig;
        collect(samples)(chunk);
      },
      error: (e) => console.error(e),
    });
    encoder.configure(config);
    for (let i = from; i < to; i++) {
      for (let a = 2; a < 8; a++) for (const s of plan) if (i + a >= s.start && i + a < s.start + s.frames) void load(s.name, i + a - s.start);
      await draw(i);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: (i - from) % 120 === 0, avc: { quantizer } });
      frame.close();
      while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 2));
    }
    await encoder.flush();
    return { samples, description: base64(new Uint8Array(info.description)), colour: info.colorSpace, width: canvas.width, height: canvas.height };
  },
  async sound() {
    const mix = new Float32Array(Math.ceil((total / FPS) * RATE) * 2);
    for (const scene of plan) {
      const tracks = [[scene.name, 1], ...(scene.beside ? [[scene.beside.name, 0.6]] : [])];
      for (const [name, level] of tracks) {
        const pcm = new Int16Array(await (await get(`/frames/${name}/audio.pcm`)).arrayBuffer());
        const at = Math.round((scene.start / FPS) * RATE);
        for (let i = 0; i < pcm.length && (at + (i >> 1)) * 2 + 1 < mix.length; i++) mix[at * 2 + i] += (pcm[i] / 32768) * level;
      }
    }
    const peak = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const samples = [];
    let info;
    const encoder = new AudioEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig) info ??= meta.decoderConfig;
        collect(samples)(chunk);
      },
      error: (e) => console.error(e),
    });
    encoder.configure({ codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 });
    const gain = peak > 0 ? Math.min(2.5, 0.8 / peak) : 1;
    for (let i = 0; i < mix.length; i += 9600) {
      const part = mix.slice(i, i + 9600).map((v) => v * gain);
      const data = new AudioData({ format: 'f32', sampleRate: RATE, numberOfFrames: part.length / 2, numberOfChannels: 2, timestamp: Math.round((i / 2 / RATE) * 1e6), data: part });
      encoder.encode(data);
      data.close();
    }
    await encoder.flush();
    return { samples, description: base64(new Uint8Array(info.description)), peak, gain };
  },
};
window.filmReady = true;
