/** Shapes piece meshes off the main thread (see `pieceMeshSource.ts`). */
import { CANONICAL_HOME, buildPieceBuffers } from './pieceBuffers';
import type { PieceMeshReply, PieceMeshRequest } from './pieceMeshSource';

self.onmessage = ({ data: { key, kind, detail, shape } }: MessageEvent<PieceMeshRequest>) => {
  const buffers = buildPieceBuffers(CANONICAL_HOME[kind], detail, shape);
  const transfer = [buffers.positions.buffer, buffers.normals.buffer, buffers.indices.buffer];
  self.postMessage({ key, buffers } satisfies PieceMeshReply, { transfer });
};
