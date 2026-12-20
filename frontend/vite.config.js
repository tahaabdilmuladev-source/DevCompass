import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    // Host-header allowlist for tunnels/port-forwards — set
    // VITE_ALLOWED_HOSTS="example.com,tunnel.example.com" to permit them.
    // Empty (default) keeps Vite's strict localhost-only behavior.
    allowedHosts: (process.env.VITE_ALLOWED_HOSTS || '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean),
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (/node_modules[\\/](three|three-globe|three-stdlib|troika-three-text|react-globe\.gl)[\\/]/.test(id)) {
            return 'globe-vendor';
          }
        },
      },
    },
  },
})
