import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The source registry is the single place a data source is declared. The dev
 * server reads it too, so a source added to registry.json also gets a proxy
 * entry without touching this file.
 */
const registryUrl = new URL('./src/connectors/registry.json', import.meta.url);
const registry = JSON.parse(readFileSync(fileURLToPath(registryUrl), 'utf8')) as {
  sources: Array<{ id: string; baseUrl: string }>;
};

const proxy: Record<string, ProxyOptions> = {};
for (const source of registry.sources) {
  if (!source.baseUrl) continue;
  proxy[`/proxy/${source.id}`] = {
    target: source.baseUrl,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(new RegExp(`^/proxy/${source.id}`), ''),
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative base so the same build works on GitHub Pages project sites.
  base: './',
  server: { port: 5173, host: '127.0.0.1', proxy },
  preview: { port: 4173, host: '127.0.0.1', proxy },
  build: { outDir: 'dist', sourcemap: false, target: 'es2022' },
});
