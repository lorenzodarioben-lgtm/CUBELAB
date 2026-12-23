import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import type { Plugin, Rolldown } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * cubing.js runs its scrambler and solver in a module worker whose entry
 * (`search-worker-entry.js`) imports cubing's shared internal chunks. Three
 * things keep that worker free of app code in the production bundle:
 *
 *  1. cubing's statically shared modules are grouped into their own chunks, so
 *     the bundler never hoists them into the app entry chunk (which touches
 *     `document` and would crash inside a worker);
 *  2. `modulePreload` is off, so dynamic imports are not wrapped in Vite's
 *     DOM-based preload helper (also unusable inside a worker);
 *  3. the worker entry keeps its exact name, `assets/search-worker-entry.js`.
 *     cubing.js first resolves the worker relative to its own chunk; with a
 *     hashed name that request falls through to index.html, which WebKit
 *     reports as a script error before cubing.js tries its fallback.
 *
 * In dev the package is excluded from dependency pre-bundling, which would
 * otherwise flatten it and break the relative worker entry URL.
 *
 * The studio boots with cubing's puzzle definitions only. The search client
 * follows when the scrambler warms up, and everything else (the twisty player
 * with its own copy of three.js, Bluetooth, puzzle geometry) stays in the lazy
 * chunks that ask for it.
 */
const CUBING = fileURLToPath(new URL('./node_modules/cubing/dist/lib/cubing/', import.meta.url));

/** A cubing entry point and every module it statically imports. */
function staticModules(...entries: string[]): Set<string> {
  const found = new Set<string>();
  const visit = (file: string) => {
    if (found.has(file)) return;
    found.add(file);
    for (const [, path] of readFileSync(file, 'utf8').matchAll(/^(?:import|\} from|import .* from) ?"(\.[^"]+)";/gm)) visit(resolve(dirname(file), path!));
  };
  entries.forEach((entry) => visit(resolve(CUBING, entry, 'index.js')));
  return found;
}
const PUZZLES = staticModules('puzzles', 'alg', 'kpuzzle');
const SEARCH = staticModules('search', 'scramble');

/**
 * `<Canvas>` registers the whole three.js namespace as JSX elements, which
 * keeps every unused class in the bundle. The scenes here register the few
 * they use themselves (`components/stage/sceneElements.ts`).
 */
function leanCanvas(): Plugin {
  return {
    name: 'cubelab:lean-canvas',
    apply: 'build',
    transform(code, id) {
      if (!/@react-three[\\/]fiber[\\/]dist[\\/]react-three-fiber\.esm\.js$/.test(id)) return;
      const lean = code.replace('React.useMemo(() => extend(THREE), []);', '').replace(/^import \* as THREE from 'three';$/m, '');
      if (/\bTHREE\./.test(lean) || lean.includes('extend(THREE)')) this.error('React Three Fiber changed its Canvas: review cubelab:lean-canvas.');
      return { code: lean, map: null };
    },
  };
}

/**
 * Starts every download a studio needs with the page, instead of one after
 * another as each module discovers the next. The studio depends on the hash,
 * which only the browser knows, so a tiny inline script picks the list.
 */
function preloadStudios(): Plugin {
  return {
    name: 'cubelab:preload-studios',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html;
        const chunks = Object.values(bundle).filter((file): file is Rolldown.OutputChunk => file.type === 'chunk');
        const chunkOf = (module: string) => {
          const chunk = chunks.find((c) => c.moduleIds.some((id) => id.replaceAll('\\', '/').endsWith(module)));
          if (!chunk) throw new Error(`No chunk contains ${module}`);
          return chunk;
        };
        const graph = (...modules: string[]) => {
          const files = new Set<string>();
          const visit = (chunk: Rolldown.OutputChunk) => {
            if (files.has(chunk.fileName)) return;
            files.add(chunk.fileName);
            for (const file of chunk.imports) visit(bundle[file] as Rolldown.OutputChunk);
          };
          modules.forEach((module) => visit(chunkOf(module)));
          return files;
        };
        const entry = graph('src/main.tsx');
        const puzzle = [...graph('cubing/puzzles/index.js')];
        const definition = chunks.find((c) => c.name.startsWith('puzzles-dynamic-3x3x3'))!.fileName;
        const list = (files: Iterable<string>) => JSON.stringify([...new Set(files)].filter((file) => !entry.has(file)).map((file) => file.replace(/^assets\/|\.js$/g, '')));
        const virtual = list([...graph('src/virtual.tsx'), ...puzzle, definition, ...graph('stage/StageCanvas.tsx')]);
        const timer = list([...graph('speed/Speed.tsx'), ...puzzle, definition]);
        const fonts = ['instrument-sans-latin-standard-normal', 'geist-mono-latin-wght-normal', 'instrument-serif-latin-400-normal'].map((name) => {
          const font = Object.keys(bundle).find((file) => file.includes(`/${name}-`) && file.endsWith('.woff2'));
          if (!font) throw new Error(`No font file for ${name}`);
          return `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${font}" />`;
        });
        const script = `<script>for(const f of location.hash==='#/timer'?${timer}:${virtual})document.head.append(Object.assign(document.createElement('link'),{rel:'modulepreload',crossOrigin:'',href:'/assets/'+f+'.js'}))</script>`;
        const imports = [...entry].filter((file) => file !== chunkOf('src/main.tsx').fileName).map((file) => `<link rel="modulepreload" crossorigin href="/${file}" />`);
        // Ahead of the stylesheet, which inline scripts would otherwise wait for.
        return html.replace(/(\s*)<script type="module"/, (tag, gap: string) => [script, ...imports, ...fonts].map((line) => gap + line).join('') + tag);
      },
    },
  };
}

const inModules = (names: string) => new RegExp(`node_modules[\\\\/](?:${names})[\\\\/]`);

export default defineConfig({
  plugins: [react(), leanCanvas(), preloadStudios()],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['cubing'] },
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: false,
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        chunkFileNames: (chunk) => (chunk.name === 'search-worker-entry' ? 'assets/search-worker-entry.js' : 'assets/[name]-[hash].js'),
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            // Vite's dynamic import wrapper, which cubing's worker also imports: kept out of the app entry.
            { name: 'preload', priority: 20, test: (id) => id.includes('vite/preload-helper') },
            { name: 'cubing-core', priority: 5, test: (id) => PUZZLES.has(resolve(id)) },
            { name: 'cubing-search', test: (id) => SEARCH.has(resolve(id)) || inModules('@cubing|random-uint-below').test(id) },
            // Keep shared React dependencies out of the lazily loaded renderer.
            { name: 'ui-runtime', priority: 10, test: inModules('react|react-dom|scheduler|zustand|use-sync-external-store') },
            // `three/build` only: cubing's twisty player brings its own copy (`three/src`) in its own lazy chunk.
            { name: 'three', test: /node_modules[\\/](?:three[\\/]build|@react-three[\\/]fiber|its-fine|react-use-measure|suspend-react)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { port: 5317, strictPort: true },
  preview: { port: 4317, strictPort: true },
});
