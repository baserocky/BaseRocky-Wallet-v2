import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function copyPublicWithoutUnusedScreenshots(): Plugin {
  return {
    name: 'copy-public-clean',
    apply: 'build',
    closeBundle() {
      const publicDir = path.resolve(__dirname, 'public');
      const outDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(publicDir)) return;
      fs.mkdirSync(outDir, { recursive: true });
      const excluded = path.join(publicDir, 'assets', 'aistudio');
      fs.cpSync(publicDir, outDir, {
        recursive: true,
        force: true,
        filter: (src) => src !== excluded && !src.startsWith(excluded + path.sep),
      });
    },
  };
}

export default defineConfig(({ command }) => {
  if (command === 'build' && process.env.NODE_ENV !== 'production') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [react(), tailwindcss(), copyPublicWithoutUnusedScreenshots()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    esbuild: command === 'build' ? { jsxDev: false } : undefined,
    build: {
      target: 'es2022',
      copyPublicDir: false,
      sourcemap: false,
      cssMinify: 'esbuild',
      reportCompressedSize: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        maxParallelFileOps: 2,
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
                return 'vendor-react';
              }
              if (id.includes('ethers')) {
                return 'vendor-ethers';
              }
              if (id.includes('@solana')) {
                return 'vendor-solana';
              }
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('motion') || id.includes('framer-motion')) {
                return 'vendor-motion';
              }
            }
          }
        }
      }
    }
  };
});
