import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy all /api requests to the Flask backend on port 5002.
// This avoids CORS issues during local development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3002,
    proxy: {
      '/api': {
        target: 'http://localhost:5002',
        changeOrigin: true,
      },
    },
  },
});
