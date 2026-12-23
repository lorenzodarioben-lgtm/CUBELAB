/** The piece shapes of `pieceBuffers.ts` as three.js geometry. */
import * as THREE from 'three';
import type { Vec3 } from '../../core/puzzle/geometry';
import { STICKERLESS_SHAPE, buildPieceBuffers } from './pieceBuffers';
import type { PieceBuffers, PieceShape } from './pieceBuffers';

export * from './pieceBuffers';

export function pieceGeometry({ positions, normals, indices }: PieceBuffers): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Meshes the piece at `home` (see `buildPieceBuffers`). */
export function buildPieceGeometry(home: Vec3, n: number, shape: PieceShape = STICKERLESS_SHAPE): THREE.BufferGeometry {
  return pieceGeometry(buildPieceBuffers(home, n, shape));
}
