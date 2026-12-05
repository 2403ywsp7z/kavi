import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ONNX Runtime's threaded WASM loader does dynamic imports that Vite's dev
// optimizer cannot reliably locate. Publish the matching runtime artifacts.
const ortDist = fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/', import.meta.url));
const ortPublic = fileURLToPath(new URL('./public/ort/', import.meta.url));
mkdirSync(ortPublic, { recursive: true });
for (const asset of [
  'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm',
]) {
  copyFileSync(`${ortDist}${asset}`, `${ortPublic}${asset}`);
}

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // ORT's runtime dynamically imports version-matched WASM modules; Vite's
    // prebundle rewrites those imports to files it does not copy.
    exclude: ['onnxruntime-web'],
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) {
            return 'charts';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'icons';
          }
          if (id.includes('node_modules/react')) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
});
