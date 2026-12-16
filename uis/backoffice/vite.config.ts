import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: {
    fs: { allow: ['.', '../website/public/fonts'] },
    proxy: { '/api/incidents': 'http://127.0.0.1:8000' },
  },
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { input: { main: 'index.html', logistics: 'logistics.html' } } },
})
