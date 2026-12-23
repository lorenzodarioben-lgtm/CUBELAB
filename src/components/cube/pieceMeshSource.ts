/**
 * Piece meshes ahead of need: a worker shapes them (`pieceMesh.worker.ts`,
 * about 150 ms for a high-tier set) while the page loads three.js and compiles
 * shaders, so the main thread never stops for them. Without a worker, or before
 * it has answered, a mesh is simply built where it is asked for: same maths,
 * same mesh.
 */
import { CANONICAL_HOME, STICKERED_SHAPE, STICKERLESS_SHAPE, buildPieceBuffers } from './pieceBuffers';
import type { PieceBuffers, PieceKind, PieceShape } from './pieceBuffers';
import { PIECE_DETAIL } from './renderTier';
import type { RenderTier } from './renderTier';
import type { CubeStyle } from '../../core/persistence/settings';

export interface PieceMeshRequest {
  readonly key: string;
  readonly kind: PieceKind;
  readonly detail: number;
  readonly shape: PieceShape;
}
export interface PieceMeshReply {
  readonly key: string;
  readonly buffers: PieceBuffers;
}

const meshKey = (shape: PieceShape, kind: PieceKind, detail: number) => `${shape.id}/${kind}@${detail}`;

const built = new Map<string, PieceBuffers>();
const pending = new Map<string, { promise: Promise<void>; resolve: () => void }>();
/** Meshes already handed out: three.js holds them from then on. */
const taken = new Set<string>();
let worker: Worker | null = null;

/** Every request is answered: stop the worker, and let meshes it never sent be built on the spot. */
function finish(): void {
  worker?.terminate();
  worker = null;
  for (const { resolve } of pending.values()) resolve();
  pending.clear();
}

function startWorker(): Worker {
  const started = new Worker(new URL('./pieceMesh.worker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<PieceMeshReply>) => {
    if (!taken.has(data.key)) built.set(data.key, data.buffers);
    pending.get(data.key)?.resolve();
    pending.delete(data.key);
    if (pending.size === 0) finish();
  };
  started.onerror = finish;
  return started;
}

/** Shapes the meshes a style shows at a tier in the background. Resolves once they can be taken; never rejects. */
export function preparePieceMeshes(style: CubeStyle, tier: RenderTier): Promise<void> {
  if (typeof Worker === 'undefined') return Promise.resolve();
  // Stickerless centres are a separate, much lighter mesh.
  const [shape, kinds]: [PieceShape, readonly PieceKind[]] =
    style === 'stickered' ? [STICKERED_SHAPE, ['corner', 'edge', 'center']] : [STICKERLESS_SHAPE, ['corner', 'edge']];
  const waits: Array<Promise<void>> = [];
  try {
    for (const kind of kinds) {
      const detail = PIECE_DETAIL[tier];
      const key = meshKey(shape, kind, detail);
      if (built.has(key) || taken.has(key)) continue;
      let request = pending.get(key);
      if (!request) {
        let resolve = () => {};
        request = { promise: new Promise<void>((done) => (resolve = done)), resolve: () => resolve() };
        pending.set(key, request);
        worker ??= startWorker();
        worker.postMessage({ key, kind, detail, shape } satisfies PieceMeshRequest);
      }
      waits.push(request.promise);
    }
  } catch {
    finish();
  }
  return Promise.all(waits).then(() => undefined);
}

/** The mesh of one piece: the worker's if it is ready, else built now. */
export function takePieceBuffers(shape: PieceShape, kind: PieceKind, detail: number): PieceBuffers {
  const key = meshKey(shape, kind, detail);
  const buffers = built.get(key) ?? buildPieceBuffers(CANONICAL_HOME[kind], detail, shape);
  built.delete(key);
  taken.add(key);
  return buffers;
}
