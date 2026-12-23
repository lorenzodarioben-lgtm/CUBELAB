/**
 * Render tiers, shared by both cube styles.
 *  high   — physical materials, finest meshes, real-time soft shadows (desktop).
 *  medium — same materials, lighter meshes, no shadow passes (touch devices).
 *  low    — standard materials, coarser meshes, no shadows.
 */
import type { Quality } from '../../core/persistence/settings';

export type RenderTier = 'high' | 'medium' | 'low';

/** Grid resolution per box face of each piece mesh, by tier (shared by both styles). */
export const PIECE_DETAIL: Readonly<Record<RenderTier, number>> = { high: 40, medium: 30, low: 24 };

/**
 * The tier a quality setting asks for. Auto: full shadows on fine pointers
 * (desktop); touch devices get the medium tier (identical materials, no extra
 * shadow passes), and sustained frame drops (`degraded`) step either down to low.
 */
export function renderTier(quality: Quality, coarse: boolean, degraded = false): RenderTier {
  if (quality === 'low' || (quality === 'auto' && degraded)) return 'low';
  return quality === 'auto' && coarse ? 'medium' : 'high';
}
