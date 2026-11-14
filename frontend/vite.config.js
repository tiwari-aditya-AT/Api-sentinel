import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Java's HttpClient resolves "localhost" to 127.0.0.1 before ::1 and does
    // not fall back. Vite's default binding can be IPv6-only, which makes the
    // backend's localhost health checks fail even while the browser works.
    host: "127.0.0.1",
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          return id.includes("node_modules/recharts/") ? "recharts" : undefined
        },
      },
    },
  },
})
