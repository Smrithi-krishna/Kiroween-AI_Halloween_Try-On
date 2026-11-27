import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy all /api requests to the Flask budget backend on port 5003.
// In development this avoids CORS issues; in production the same paths
// are served by the backend directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3003,
    proxy: {
      '/api': {
        target: 'http://localhost:5003',
        changeOrigin: true,
      },
    },
  },
});
