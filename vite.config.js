import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/harshal-shr-live-infra-monitor-or-rust-proxy-visualizer/',
})
