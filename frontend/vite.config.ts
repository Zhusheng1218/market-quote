import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.MARKET_QUOTE_PROXY_TARGET || 'http://127.0.0.1:8000'
const proxy = {
  '/api': apiTarget,
  '/health': apiTarget,
  '/docs': apiTarget,
  '/openapi.json': apiTarget,
}

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
})
