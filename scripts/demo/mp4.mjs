/** A minimal MP4 writer: one H.264 track, one optional AAC track, index first so it starts at once. */

const u8 = (...v) => Buffer.from(v);
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type), body]); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const matrix = Buffer.concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));

function descriptor(tag, body) {
  return Buffer.concat([u8(tag, 0x80, 0x80, 0x80, body.length), body]);
}

function sampleTable(entry, track, offsets) {
  const { samples, duration } = track;
  const sync = samples.flatMap((s, i) => (s.key ? [u32(i + 1)] : []));
  return box('stbl',
    full('stsd', 0, u32(1), entry),
    full('stts', 0, u32(1), u32(samples.length), u32(duration)),
    full('stsc', 0, u32(1), u32(1), u32(1), u32(1)),
    full('stsz', 0, u32(0), u32(samples.length), ...samples.map((s) => u32(s.data.length))),
    full('stco', 0, u32(offsets.length), ...offsets.map(u32)),
    ...(track.kind === 'video' ? [full('stss', 0, u32(sync.length), ...sync)] : []));
}

function trackBox(track, id, movieScale, offsets) {
  const length = track.samples.length * track.duration;
  const seconds = length / track.scale;
  const video = track.kind === 'video';
  const entry = video
    ? box('avc1', Buffer.alloc(6), u16(1), Buffer.alloc(16), u16(track.width), u16(track.height), u32(0x480000), u32(0x480000), u32(0), u16(1), Buffer.alloc(32), u16(24), u16(0xffff),
        box('avcC', track.description), box('colr', Buffer.from('nclx'), u16(track.colour.primaries), u16(track.colour.transfer), u16(track.colour.matrix), u8(track.colour.full ? 0x80 : 0)),
        box('pasp', u32(1), u32(1)))
    : box('mp4a', Buffer.alloc(6), u16(1), Buffer.alloc(8), u16(track.channels), u16(16), u32(0), u32(track.scale * 65536),
        full('esds', 0, descriptor(3, Buffer.concat([u16(id), u8(0), descriptor(4, Buffer.concat([u8(0x40, 0x15, 0, 0, 0), u32(192000), u32(192000), descriptor(5, track.description)])), descriptor(6, u8(2))]))));
  // Skip the encoder's priming samples so sound and picture line up.
  const edit = track.priming ? [box('edts', full('elst', 0, u32(1), u32(Math.round(((length - track.priming) / track.scale) * movieScale)), u32(track.priming), u32(0x10000)))] : [];
  return box('trak',
    full('tkhd', 3, u32(0), u32(0), u32(id), u32(0), u32(Math.round(seconds * movieScale)), Buffer.alloc(8), u16(0), u16(0), u16(video ? 0 : 0x100), u16(0), matrix, u32((track.width ?? 0) * 65536), u32((track.height ?? 0) * 65536)),
    ...edit,
    box('mdia',
      full('mdhd', 0, u32(0), u32(0), u32(track.scale), u32(length), u16(0x55c4), u16(0)),
      full('hdlr', 0, u32(0), Buffer.from(video ? 'vide' : 'soun'), Buffer.alloc(12), Buffer.from('\0')),
      box('minf', video ? full('vmhd', 1, Buffer.alloc(8)) : full('smhd', 0, Buffer.alloc(4)), box('dinf', full('dref', 0, u32(1), full('url ', 1))), sampleTable(entry, track, offsets))));
}

/** Tracks: { kind, scale, duration (of each sample, in scale units), samples: [{ data, key }], description, … }. */
export function writeMp4(tracks) {
  const movieScale = 1000;
  const ftyp = box('ftyp', Buffer.from('isom'), u32(512), Buffer.from('isomiso2avc1mp41'));
  // Interleave by time so players can stream it.
  const order = tracks
    .flatMap((t, track) => t.samples.map((s, index) => ({ track, index, time: (index * t.duration) / t.scale, data: s.data })))
    .sort((a, b) => a.time - b.time || a.track - b.track);
  const build = (start) => {
    const offsets = tracks.map(() => []);
    let at = start;
    for (const chunk of order) {
      offsets[chunk.track].push(at);
      at += chunk.data.length;
    }
    const length = Math.max(...tracks.map((t) => (t.samples.length * t.duration) / t.scale));
    return box('moov',
      full('mvhd', 0, u32(0), u32(0), u32(movieScale), u32(Math.round(length * movieScale)), u32(0x10000), u16(0x100), Buffer.alloc(10), matrix, Buffer.alloc(24), u32(tracks.length + 1)),
      ...tracks.map((t, i) => trackBox(t, i + 1, movieScale, offsets[i])));
  };
  const head = ftyp.length + build(0).length + 8;
  const moov = build(head);
  const data = order.map((c) => c.data);
  return Buffer.concat([ftyp, moov, u32(8 + data.reduce((n, d) => n + d.length, 0)), Buffer.from('mdat'), ...data]);
}
