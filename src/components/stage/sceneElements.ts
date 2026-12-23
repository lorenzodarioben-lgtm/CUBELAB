/**
 * The three.js classes the scenes create as JSX elements. Registering just
 * these (production's `<Canvas>` registers none, see `vite.config.ts`) lets the
 * bundler drop the rest of three.js. A new intrinsic element needs its class here.
 */
import { extend } from '@react-three/fiber';
import { DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry } from 'three';

extend({ DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry });
