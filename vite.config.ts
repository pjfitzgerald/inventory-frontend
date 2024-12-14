// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173 // Changed from 3000 to avoid conflict with Rails
  },
  build: {
    outDir: 'dist/renderer'
  }
});