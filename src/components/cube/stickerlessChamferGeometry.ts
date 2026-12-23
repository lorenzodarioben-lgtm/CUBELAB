/** Approved Stickerless Gloss centre: flat circle with a microscopically convex chamfer lip. */
import * as THREE from 'three';
import { INNER_RADIUS, PIECE_HALF, PILLOW, RIM_RADIUS } from './pieceGeometry';

// Local to the Gloss centre; shared piece radii are never changed.
export const HOUSING_CORNER_RADIUS = INNER_RADIUS.center * .97;
const APPROVED = { radius: .4255, drop: .073, softening: .008 } as const;
export const CONVEXITY_BOUND = 0.0015;
export const CONVEXITY_AMPLITUDE = 0.00149997;
/** Endpoint-tangent bow, restricted to the original straight lip. No junction is re-softened. */
export function lipBow(s: number, span: number) {
  const length = span - APPROVED.softening, u = (s - APPROVED.softening) / length;
  if (u <= 1e-12 || u >= 1 - 1e-12) return { height: 0, radial: 0, angularFactor: 0 };
  const derivative = 32 * u * (1 - u) * (1 - 2 * u);
  return { height: CONVEXITY_AMPLITUDE * 16 * u * u * (1 - u) * (1 - u),
    radial: CONVEXITY_AMPLITUDE * derivative / length,
    angularFactor: CONVEXITY_AMPLITUDE * derivative * u / length };
}
const TOP = PIECE_HALF + PILLOW;
const SIDE = PIECE_HALF - RIM_RADIUS;
export const STICKERLESS_CHAMFER_SURFACE = {
  plateauRadius: APPROVED.radius, top: TOP, side: SIDE,
  drop: APPROVED.drop, softening: APPROVED.softening, cornerRadius: HOUSING_CORNER_RADIUS,
} as const;

/**
 * The two plan dimensions a renderer may refine: the flat disc's radius and the
 * corner radius of the rounded-square body under the lip. Everything else (top,
 * drop, softening, bow, walls) is the approved centre. Production (v1) uses
 * `CHAMFER_PLAN`, the approved values.
 */
export interface ChamferPlan { readonly radius: number; readonly cornerRadius: number }
export const CHAMFER_PLAN: ChamferPlan = { radius: APPROVED.radius, cornerRadius: HOUSING_CORNER_RADIUS };

/** Exact original rounded-square outline, including its angular derivative. */
export function chamferOutline(angle: number, plan: ChamferPlan = CHAMFER_PLAN) {
  const x = Math.cos(angle), z = Math.sin(angle), ax = Math.abs(x), az = Math.abs(z);
  const h = PIECE_HALF, r = plan.cornerRadius, k = h - r;
  let radius: number, nx: number, nz: number;
  if (Math.min(ax, az) * h <= k * Math.max(ax, az)) {
    radius = h / Math.max(ax, az); nx = ax > az ? Math.sign(x) : 0; nz = ax > az ? 0 : Math.sign(z);
  } else {
    const sum = ax + az;
    radius = k * sum + Math.sqrt(r * r - 2 * k * k + k * k * sum * sum);
    nx = Math.sign(x) * (radius * ax - k) / r; nz = Math.sign(z) * (radius * az - k) / r;
  }
  return { radius, nx, nz, derivative: -radius * (-nx * z + nz * x) / (nx * x + nz * z) };
}

/** Only the top junction rounds; the remainder is exactly straight, without an inflection. */
function softenedLine(s: number, w: number) {
  if (s >= w) return { value: s - w / 2, derivative: 1 };
  const a = Math.PI * s / w;
  return { value: s / 2 - w / (2 * Math.PI) * Math.sin(a), derivative: .5 - .5 * Math.cos(a) };
}

export function sampleChamferSurface(angle: number, region: 'plateau' | 'lip', t: number, plan: ChamferPlan = CHAMFER_PLAN) {
  const p = { ...APPROVED, radius: plan.radius }, ex = Math.cos(angle), ez = Math.sin(angle), o = chamferOutline(angle, plan);
  const span = o.radius - p.radius, radius = region === 'plateau' ? p.radius * t : p.radius + span * t;
  if (region === 'plateau') return { position: [radius * ex, TOP, radius * ez] as const, normal: [0, 1, 0] as const, radius };
  const f = softenedLine(span * t, p.softening), denominator = span - p.softening / 2;
  const bow = lipBow(span * t, span);
  const y = TOP - p.drop * f.value / denominator + bow.height;
  const radialNormal = p.drop * f.derivative / denominator - bow.radial;
  const tangentialNormal = -p.drop * f.value * o.derivative / (denominator * denominator * radius) + bow.angularFactor * o.derivative / radius;
  const nx = radialNormal * ex - tangentialNormal * ez, nz = radialNormal * ez + tangentialNormal * ex;
  const length = Math.hypot(nx, 1, nz);
  return { position: [radius * ex, y, radius * ez] as const, normal: [nx / length, 1 / length, nz / length] as const, radius };
}

/** Exact approved mesh buffers. Coincident lower-junction vertices retain the separate lip/body normals. */
export function buildStickerlessChamferGeometry(detail: number, plan: ChamferPlan = CHAMFER_PLAN): THREE.BufferGeometry {
  const p = { ...APPROVED, radius: plan.radius }, sectors = detail * 4;
  const positions: number[] = [0, TOP, 0], normals: number[] = [0, 1, 0], indices: number[] = [];
  const lipSteps = Math.max(16, Math.round(detail * .5)), ringCount = 1 + 12 + lipSteps;
  for (let j = 0; j < ringCount; j++) for (let i = 0; i < sectors; i++) {
    const angle = i * Math.PI * 2 / sectors, span = chamferOutline(angle, plan).radius - p.radius;
    const distance = j === 0 ? 0 : j <= 12 ? p.softening * j / 12 : p.softening + (span - p.softening) * (j - 12) / lipSteps;
    const point = sampleChamferSurface(angle, j === 0 ? 'plateau' : 'lip', j === 0 ? 1 : distance / span, plan);
    positions.push(...point.position); normals.push(...point.normal);
  }
  for (let i = 0; i < sectors; i++) {
    const next = (i + 1) % sectors; indices.push(0, 1 + next, 1 + i);
    for (let j = 0; j < ringCount - 1; j++) {
      const a = 1 + j * sectors + i, b = 1 + j * sectors + next;
      indices.push(a, b, b + sectors, a, b + sectors, a + sectors);
    }
  }
  const wallStart = positions.length / 3;
  for (const y of [SIDE, 0, -PIECE_HALF]) for (let i = 0; i < sectors; i++) {
    const a = i * Math.PI * 2 / sectors, o = chamferOutline(a, plan);
    positions.push(o.radius * Math.cos(a), y, o.radius * Math.sin(a)); normals.push(o.nx, 0, o.nz);
  }
  const bottom = positions.length / 3; positions.push(0, -PIECE_HALF, 0); normals.push(0, -1, 0);
  for (let i = 0; i < sectors; i++) {
    const next = (i + 1) % sectors;
    for (let j = 0; j < 2; j++) {
      const a = wallStart + j * sectors + i, b = wallStart + j * sectors + next;
      indices.push(a, b, b + sectors, a, b + sectors, a + sectors);
    }
    const last = wallStart + 2 * sectors; indices.push(last + i, last + next, bottom);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices); geometry.computeBoundingSphere(); return geometry;
}

// Own only the replacement centre; edges/corners continue sharing the existing piece cache.
const cache = new Map<string, { geometry: THREE.BufferGeometry | null; users: number }>();
const cacheKey = (detail: number, plan: ChamferPlan) => `${detail}:${plan.radius}:${plan.cornerRadius}`;
/** Borrows the centre; the returned function builds it when first called. */
export function acquireStickerlessChamferGeometry(detail: number, plan: ChamferPlan = CHAMFER_PLAN): () => THREE.BufferGeometry {
  const key = cacheKey(detail, plan), entry = cache.get(key) ?? { geometry: null, users: 0 };
  cache.set(key, entry); entry.users++;
  return () => (entry.geometry ??= buildStickerlessChamferGeometry(detail, plan));
}
export function releaseStickerlessChamferGeometry(detail: number, plan: ChamferPlan = CHAMFER_PLAN): void {
  const entry = cache.get(cacheKey(detail, plan));
  if (entry && entry.users > 0 && --entry.users === 0) entry.geometry?.dispose();
}

/** Exact derivative of a centre's geometry (`plan`), preserving all production material response. */
export function chamferNormalsGlsl(plan: ChamferPlan = CHAMFER_PLAN): string {
  const centre = { ...APPROVED, radius: plan.radius }, corner = plan.cornerRadius;
  return /* glsl */ `
uniform mat3 normalMatrix;
uniform vec4 uCentreSurface;
vec3 pieceAnalyticRimNormal(vec3 p, int face) {
  float r=length(p.xz); if(r<=${centre.radius.toFixed(9)}) return vec3(0.,1.,0.);
  vec2 e=p.xz/r, a=abs(e), tangent=vec2(-e.y,e.x);
  float h=${PIECE_HALF}, c=${corner}, k=h-c, outer; vec2 n;
  if(min(a.x,a.y)*h<=k*max(a.x,a.y)){outer=h/max(a.x,a.y);n=a.x>a.y?vec2(sign(e.x),0.):vec2(0.,sign(e.y));}
  else {float sum=a.x+a.y;outer=k*sum+sqrt(c*c-2.*k*k+k*k*sum*sum);n=sign(e)*(outer*a-k)/c;}
  if(p.y<${(TOP - APPROVED.drop - 1e-6).toFixed(9)}) return vec3(n.x,0.,n.y);
  float angular=-outer*dot(n,tangent)/dot(n,e);
  float span=outer-${centre.radius.toFixed(9)}, w=${centre.softening.toFixed(9)}, s=max(0.,r-${centre.radius.toFixed(9)});
  float f=s-w*.5, df=1.;
  if(s<w){float angle=3.141592653589793*s/w;f=s*.5-w/(2.*3.141592653589793)*sin(angle);df=.5-.5*cos(angle);}
  float denominator=span-w*.5;
  float radial=${centre.drop.toFixed(9)}*df/denominator;
  float around=-${centre.drop.toFixed(9)}*f*angular/(denominator*denominator*r);
  // Exact radial/angular derivatives of the same experimental height offset.
  float lipLength=span-w, u=(s-w)/lipLength;
  if(u>0. && u<1.) {
    float bowDerivative=32.*u*(1.-u)*(1.-2.*u);
    float bowSlope=0.001499970000*bowDerivative/lipLength;
    radial-=bowSlope;
    around+=bowSlope*u*angular/r;
  }
  vec2 horizontal=radial*e+around*tangent;
  return normalize(vec3(horizontal.x,1.,horizontal.y));
}`;
}

/** The approved (production) centre's normals. */
export const STICKERLESS_CHAMFER_NORMALS = chamferNormalsGlsl();
