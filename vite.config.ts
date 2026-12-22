import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const rootDir = process.cwd();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    assetsDir: 'bundles',
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      input: {
        main: path.resolve(rootDir, 'index.html'),
        admin: path.resolve(rootDir, 'admin.html'),
      },
      output: {
        entryFileNames: 'bundles/[name]-[hash].js',
        chunkFileNames: 'bundles/[name]-[hash].js',
        assetFileNames: 'bundles/[name]-[hash][extname]',
        manualChunks: {
          reactVendor: ['react', 'react-dom', 'framer-motion'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
  },
});
