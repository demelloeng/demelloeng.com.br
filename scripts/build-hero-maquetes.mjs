import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(new URL('../orcamento-src/package.json', import.meta.url));
const { build } = await import(new URL('./dist/node/index.js', pathToFileURL(require.resolve('vite/package.json'))));
const entry = new URL('../assets/js/hero-maquetes-cena.mjs', import.meta.url);
const three = '../vendor/three/build/three.module.js';
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    minify: 'esbuild',
    lib: { entry: fileURLToPath(entry), formats: ['es'], fileName: 'hero-maquetes-cena.bundle' },
    rollupOptions: { external: [three] },
  },
});
const [bundle] = Array.isArray(result) ? result : [result];
const chunk = bundle.output.find(item => item.type === 'chunk' && item.isEntry);
await writeFile(new URL('./hero-maquetes-cena.bundle.mjs', entry), chunk.code);
