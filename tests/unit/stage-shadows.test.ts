/**
 * When the stage redraws its shadows (`contactShadow.ts`), and the change to
 * three's prefilter shader that makes it compile fast (`prefilter.ts`).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ContactShadow, ShadowWatch } from '../../src/components/stage/contactShadow';
import { createPrefilter } from '../../src/components/stage/prefilter';
import type { PmremInternals } from '../../src/components/stage/prefilter';

function stage() {
  const scene = new THREE.Scene();
  const cube = new THREE.Group();
  const piece = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  cube.add(piece);
  scene.add(cube, key);
  const watch = new ShadowWatch();
  expect(watch.changed(scene)).toBe(true);
  expect(watch.changed(scene)).toBe(false);
  return { scene, cube, piece, key, watch };
}

describe('shadow redraws', () => {
  it('happen when a piece, the view or the light moves, and not while everything is still', () => {
    const { scene, cube, piece, key, watch } = stage();
    for (const move of [() => (piece.position.x = 1), () => cube.rotateY(0.1), () => (key.position.y = 9)]) {
      move();
      expect(watch.changed(scene)).toBe(true);
      expect(watch.changed(scene)).toBe(false);
    }
  });

  it('happen when something appears, disappears or changes shape, but not for what is hidden', () => {
    const { scene, piece, watch } = stage();
    const outline = new THREE.Mesh(new THREE.BufferGeometry());
    outline.visible = false;
    scene.add(outline);
    expect(watch.changed(scene)).toBe(false);
    outline.visible = true;
    expect(watch.changed(scene)).toBe(true);
    outline.visible = false;
    expect(watch.changed(scene)).toBe(true);
    piece.geometry = new THREE.BufferGeometry();
    expect(watch.changed(scene)).toBe(true);
    // A colour casts no shadow.
    (piece.material as THREE.MeshBasicMaterial).color.set('red');
    expect(watch.changed(scene)).toBe(false);
  });

  it('start over when asked, as after a lost context', () => {
    const { scene, watch } = stage();
    watch.reset();
    expect(watch.changed(scene)).toBe(true);
  });
});

describe('the contact shadow pass', () => {
  it('leaves the scene and its own plane as they were', () => {
    const background = new THREE.Color('red');
    const scene = new THREE.Scene();
    scene.background = background;
    const shadow = new ContactShadow();
    const drawn: Array<{ plane: boolean; override: boolean }> = [];
    let target: unknown = 'canvas';
    const gl = {
      setRenderTarget: (next: unknown) => (target = next),
      render: (object: THREE.Object3D) => {
        if (object === scene) drawn.push({ plane: shadow.object.visible, override: scene.overrideMaterial !== null });
      },
    } as unknown as THREE.WebGLRenderer;
    shadow.render(gl, scene);
    expect(drawn).toEqual([{ plane: false, override: true }]);
    expect(target).toBeNull();
    expect(scene.background).toBe(background);
    expect(scene.overrideMaterial).toBeNull();
    expect(shadow.object.visible).toBe(true);
    shadow.dispose();
  });
});

describe('the environment prefilter', () => {
  it("keeps three's sample count, in a loop its compiler does not unroll", () => {
    const generator = createPrefilter({} as THREE.WebGLRenderer);
    const internals = generator as unknown as PmremInternals;
    internals._setSize!(256);
    internals._allocateTargets!();
    const { fragmentShader, defines } = internals._ggxMaterial as THREE.ShaderMaterial;
    expect(defines.GGX_SAMPLES).toBe(256);
    expect(fragmentShader).toContain('i < uint(float(GGX_SAMPLES) + max(0.0, roughness - 2.0));');
    expect(fragmentShader).not.toContain('i < uint(GGX_SAMPLES);');
    generator.dispose();
  });
});
