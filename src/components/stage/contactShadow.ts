/**
 * The soft contact shadow on the studio floor, and when shadows are redrawn.
 *
 * The pass is drei's `ContactShadows` (the scene's depth seen from below, blurred
 * twice, on a plane), with two differences that never show: its shaders can be
 * compiled ahead with the rest of a look, and nothing is redrawn while the cube
 * and everything around it stand still, so zooming, hovering or fading panels
 * cost one pass over the cube instead of four.
 */
import * as THREE from 'three';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';

const SIZE = 8.5;
const FAR = 3.4;
const BLUR = 2.4;
const OPACITY = 0.82;
const RESOLUTION = 512;

/** Black, denser near the floor: the piece nearest it stays darkest. */
function depthMaterial(): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial();
  material.depthTest = material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms = { ...shader.uniforms, ucolor: { value: new THREE.Color('#000000') } };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 ucolor;\nvoid main() {')
      .replace('vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'vec4( ucolor * fragCoordZ * 2.0, ( 1.0 - fragCoordZ ) * 1.0 );');
  };
  return material;
}

export class ContactShadow {
  /** Hangs on the floor; the pass looks up from it. */
  readonly object = new THREE.Group();
  readonly #camera = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 0, FAR);
  readonly #target = new THREE.WebGLRenderTarget(RESOLUTION, RESOLUTION, { generateMipmaps: false });
  readonly #blurTarget = new THREE.WebGLRenderTarget(RESOLUTION, RESOLUTION, { generateMipmaps: false });
  readonly #plane = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(Math.PI / 2);
  readonly #depth = depthMaterial();
  readonly #blurX = new THREE.ShaderMaterial(HorizontalBlurShader);
  readonly #blurY = new THREE.ShaderMaterial(VerticalBlurShader);
  readonly #blurMesh = new THREE.Mesh(this.#plane);
  readonly #shown = new THREE.MeshBasicMaterial({ transparent: true, map: this.#target.texture, opacity: OPACITY, depthWrite: false });

  constructor() {
    this.#blurX.depthTest = this.#blurY.depthTest = false;
    this.object.rotation.x = Math.PI / 2;
    const plane = new THREE.Mesh(this.#plane, this.#shown);
    plane.scale.set(1, -1, 1);
    plane.rotation.x = -Math.PI / 2;
    this.object.add(plane, this.#camera);
  }

  /** What the canvas draws, and what the pass draws off screen, for compiling ahead. */
  get compileOnScreen(): readonly THREE.Material[] {
    return [this.#shown];
  }
  get compileOffScreen(): readonly THREE.Material[] {
    return [this.#depth, this.#blurX, this.#blurY];
  }

  render(gl: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const { background, overrideMaterial } = scene;
    const { visible } = this.object;
    this.object.visible = false;
    scene.background = null;
    scene.overrideMaterial = this.#depth;
    gl.setRenderTarget(this.#target);
    gl.render(scene, this.#camera);
    this.#blur(gl, BLUR);
    this.#blur(gl, BLUR * 0.4);
    gl.setRenderTarget(null);
    this.object.visible = visible;
    scene.overrideMaterial = overrideMaterial;
    scene.background = background;
  }

  #blur(gl: THREE.WebGLRenderer, amount: number): void {
    this.#blurMesh.material = this.#blurX;
    this.#blurX.uniforms.tDiffuse!.value = this.#target.texture;
    this.#blurX.uniforms.h!.value = amount / 256;
    gl.setRenderTarget(this.#blurTarget);
    gl.render(this.#blurMesh, this.#camera);
    this.#blurMesh.material = this.#blurY;
    this.#blurY.uniforms.tDiffuse!.value = this.#blurTarget.texture;
    this.#blurY.uniforms.v!.value = amount / 256;
    gl.setRenderTarget(this.#target);
    gl.render(this.#blurMesh, this.#camera);
  }

  dispose(): void {
    this.#target.dispose();
    this.#blurTarget.dispose();
    this.#plane.dispose();
    for (const material of [...this.compileOnScreen, ...this.compileOffScreen]) material.dispose();
  }
}

/** The high tier's shadows (this pass and the key light's shadow map), drawn only on frames where they change. */
export class StageShadows {
  readonly #watch = new ShadowWatch();

  /** Takes over from three.js, which redraws shadow maps with every render. Returns the hand-back. */
  attach(gl: THREE.WebGLRenderer): () => void {
    const canvas = gl.domElement;
    // A restored context has lost what was drawn.
    const redraw = () => this.#watch.reset();
    redraw();
    gl.shadowMap.autoUpdate = false;
    canvas.addEventListener('webglcontextrestored', redraw);
    return () => {
      canvas.removeEventListener('webglcontextrestored', redraw);
      gl.shadowMap.autoUpdate = true;
    };
  }

  /** Once a frame, after everything has moved. */
  update(gl: THREE.WebGLRenderer, scene: THREE.Scene, contact: ContactShadow): void {
    if (!this.#watch.changed(scene)) return;
    // The key light's map is drawn by the next render: the contact pass's own.
    gl.shadowMap.needsUpdate = true;
    contact.render(gl, scene);
  }
}

/**
 * Whether anything that casts a shadow, or catches the light that does, has
 * changed since the last look: every visible mesh's pose and shape, and every
 * shadow light's.
 */
export class ShadowWatch {
  #seen: number[] = [];

  /** Forget the last look, so the next one reports a change. */
  reset(): void {
    this.#seen = [];
  }

  changed(scene: THREE.Scene): boolean {
    scene.updateMatrixWorld();
    const seen = this.#seen;
    let at = 0;
    let changed = false;
    const note = (value: number) => {
      if (seen[at] !== value) {
        seen[at] = value;
        changed = true;
      }
      at++;
    };
    scene.traverseVisible((object) => {
      const mesh = object as THREE.Mesh & THREE.Light;
      if (!mesh.isMesh && !(mesh.isLight && mesh.castShadow)) return;
      note(object.id);
      if (mesh.isMesh) note(mesh.geometry.id);
      for (const element of object.matrixWorld.elements) note(element);
    });
    if (seen.length !== at) {
      seen.length = at;
      changed = true;
    }
    return changed;
  }
}
