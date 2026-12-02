import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')

// Each module keeps its own backend; the website proxies to all of them.
const to = (port, rewrite) => ({
  target: `http://127.0.0.1:${port}`,
  changeOrigin: true,
  ...(rewrite ? { rewrite } : {}),
})
const proxy = {
  '/api/transform':     to(8000),                              // AI Try-On (FastAPI)
  '/api/tryon/health':  to(8000, () => '/api/health'),
  '/api/products':      to(8002),                              // Product discovery (FastAPI)
  '/api/budget':        to(5003),                              // Budget optimiser (Flask)
  '/api/shopping':      to(5002),                              // Costume catalogue (Flask)
}

export default defineConfig({
  plugins: [react()],
  // Costume photos (/costumes) and MediaPipe WASM (/wasm) live with the try-on module.
  publicDir: path.resolve(repo, 'modules/tryon/frontend/public'),
  resolve: {
    // Module source files import React from their own folders; use one copy.
    dedupe: ['react', 'react-dom'],
    alias: { '@modules': path.resolve(repo, 'modules') },
  },
  server: {
    port: 5180,
    fs: { allow: [repo] },
    proxy,
  },
  preview: { port: 5180, proxy },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
})
