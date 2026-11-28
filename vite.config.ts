import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { fileURLToPath } from 'url';

import tailwindcss from '@tailwindcss/vite';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        {
          src: [
            'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
            'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
          ],
          dest: 'wasm',
          rename: { stripBase: 3 },
        },
        {
          src: 'node_modules/pdfmarkdown-ppocrv5-models/detection/*.ort',
          dest: 'models/detection',
          rename: { stripBase: 3 },
        },
        {
          src: 'node_modules/pdfmarkdown-ppocrv5-models/recognition/*',
          dest: 'models/recognition',
          rename: { stripBase: 3 },
        },
        {
          src: 'node_modules/pdfmarkdown-ppocrv5-models/LICENSE',
          dest: 'models',
          rename: { stripBase: 2 },
        },
      ],
    }),
  ],
  resolve: {
    alias: {
      '@components': path.resolve(__dirname, './src/components'),
      '@utils': path.resolve(__dirname, './src/utils'),
    },
  },
  build: {
    outDir: 'build',
    rollupOptions: {
      input: {
        main: './index.html',
      },
    },
  },
});
