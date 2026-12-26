import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The API runs on http://localhost:5180 (backend launch profile "http").
// /api calls are proxied, so the browser sees one origin and no CORS is needed in development.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.VITE_API_TARGET ?? 'http://localhost:5180', changeOrigin: true },
    },
  },
})
