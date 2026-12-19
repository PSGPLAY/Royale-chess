import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";
import { themeManifestPlugin } from './themeManifestPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), themeManifestPlugin(), ...(process.env.VERCEL ? [] : [cloudflare()])],
  server: {
    host: true,
    port: 5173,
    // Keep mobile browsers on the Vite origin and proxy game traffic to the
    // backend running on this same development machine.
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
      },
    },
  },
})
