import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // index.html links the branded icons and manifest at /api/branding/..., so mirror the production
    // reverse proxy in dev (API on port 4000)
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
