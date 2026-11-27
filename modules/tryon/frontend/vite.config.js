import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    headers: {
      // Required for WASM + SharedArrayBuffer
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    // Let MediaPipe handle its own ESM bundling — do not pre-bundle
    exclude: ['@mediapipe/tasks-vision'],
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      // Keep MediaPipe as external-ish; let its own bundle handle WASM loading
      output: {
        manualChunks: {
          mediapipe: ['@mediapipe/tasks-vision'],
        },
      },
    },
  },
})
