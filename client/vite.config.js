import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API is reached through this proxy so the browser only ever talks to the Vite origin.
// That keeps requests same-origin and lets other devices on the network (phones) use the app,
// since a hardcoded localhost would point at the device itself.
const apiProxy = {
  '/api': {
    target: 'http://localhost:5102',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
})
