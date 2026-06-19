import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  server: {
    port: 5174,
    proxy: {
      // Go engine — REST
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // Market-data WebSocket proxy (must come BEFORE the /ws rule — longer prefix wins)
      '/ws/stream': {
        target: 'ws://localhost:8080',
        ws: true,
        changeOrigin: true,
      },
      // Signals WebSocket
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
        changeOrigin: true,
      },
      // Laravel — authenticated API endpoints
      '/lapi': {
        target: 'http://localhost:8000',
        changeOrigin: false,  // keep Host: localhost so Laravel session cookies match
      },
      // Laravel auth pages — proxied so the React app can redirect to /login when unauthenticated.
      // changeOrigin: false keeps Host as localhost:5174, so Laravel generates redirects back to port 5174.
      '/login': {
        target: 'http://localhost:8000',
        changeOrigin: false,
      },
      '/register': {
        target: 'http://localhost:8000',
        changeOrigin: false,
      },
      '/logout': {
        target: 'http://localhost:8000',
        changeOrigin: false,
      },
    },
  },
})
