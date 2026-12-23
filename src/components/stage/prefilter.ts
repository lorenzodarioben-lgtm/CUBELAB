/**
 * three's environment prefilter (PMREMGenerator), with one change that only the
 * shader compiler sees. The GGX convolution loops over a constant number of
 * samples, which D3D's compiler unrolls: about a second per map size on a
 * laptop, an order of magnitude more than the loop itself needs. Adding a term
 * that is always zero (roughness never reaches 2) keeps it a loop; every texel
 * comes out the same.
 */
import * as THREE from 'three';

/** PMREMGenerator internals (three r182) holding one map size's prefilter shaders. */
export interface PmremInternals {
  _setSize?: (cubeSize: number) => void;
  _allocateTargets?: () => THREE.WebGLRenderTarget;
  _blurMaterial?: THREE.Material | null;
  _ggxMaterial?: THREE.Material | null;
}

const UNROLLED = 'i < uint(GGX_SAMPLES);';
const LOOPED = 'i < uint(float(GGX_SAMPLES) + max(0.0, roughness - 2.0));';

/** A PMREMGenerator whose GGX shader compiles fast (three's own, should its internals ever change). */
export function createPrefilter(renderer: THREE.WebGLRenderer): THREE.PMREMGenerator {
  const generator = new THREE.PMREMGenerator(renderer);
  const internals = generator as unknown as PmremInternals;
  const allocate = internals._allocateTargets;
  if (typeof allocate === 'function') {
    internals._allocateTargets = () => {
      const target = allocate.call(generator);
      const ggx = internals._ggxMaterial as THREE.ShaderMaterial | null | undefined;
      if (ggx?.fragmentShader) ggx.fragmentShader = ggx.fragmentShader.replace(UNROLLED, LOOPED);
      return target;
    };
  }
  return generator;
}
