/**
 * Canonical piece meshes (corner, edge, centre) per piece design and
 * resolution. Each is shaped once, in the background where possible
 * (`pieceMeshSource.ts`), and kept CPU-side in a reference-counted cache:
 * switching style, finish or back to a tier never rebuilds them, while their GPU
 * buffers are released as soon as no live resource set uses them (a released
 * geometry re-uploads on next use).
 */
import type * as THREE from 'three';
import type { CubieKind } from '../../core/puzzle/cubies';
import { pieceGeometry } from './pieceGeometry';
import type { PieceShape } from './pieceGeometry';
import { takePieceBuffers } from './pieceMeshSource';

export type PieceSet = Readonly<Record<CubieKind, THREE.BufferGeometry>>;

const cache = new Map<string, { set: PieceSet; built: Set<THREE.BufferGeometry>; users: number }>();
export interface CenterMeshOverride {
  readonly id: string;
  readonly build: (detail: number) => THREE.BufferGeometry;
}
const keyOf = (shape: PieceShape, detail: number, center?: CenterMeshOverride) => `${shape.id}@${detail}${center ? `:${center.id}` : ''}`;

/** Borrows the canonical meshes of a design at a resolution (each built when first read). */
export function acquirePieceMeshes(shape: PieceShape, detail: number, center?: CenterMeshOverride): PieceSet {
  const key = keyOf(shape, detail, center);
  let entry = cache.get(key);
  if (!entry) {
    const meshes: Partial<Record<CubieKind, THREE.BufferGeometry>> = {};
    const built = new Set<THREE.BufferGeometry>();
    const mesh = (kind: CubieKind) => {
      const geometry = (meshes[kind] ??= kind === 'center' && center ? center.build(detail) : pieceGeometry(takePieceBuffers(shape, kind, detail)));
      built.add(geometry);
      return geometry;
    };
    const set: PieceSet = {
      get corner() {
        return mesh('corner');
      },
      get edge() {
        return mesh('edge');
      },
      get center() {
        return mesh('center');
      },
    };
    entry = { set, built, users: 0 };
    cache.set(key, entry);
  }
  entry.users++;
  return entry.set;
}

/** Returns borrowed meshes; the last user frees their GPU buffers (CPU data stays cached). */
export function releasePieceMeshes(shape: PieceShape, detail: number, center?: CenterMeshOverride): void {
  const entry = cache.get(keyOf(shape, detail, center));
  if (!entry) return;
  entry.users = Math.max(0, entry.users - 1);
  if (entry.users === 0) entry.built.forEach((g) => g.dispose());
}
