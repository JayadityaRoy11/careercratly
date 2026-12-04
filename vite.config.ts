import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(root, './src'),
    },
  },
  server: {
    port: 5173,
    // Backend (Python) lives in the same folder; don't watch it.
    watch: {
      ignored: ['**/.venv/**', '**/app/**', '**/tests/**', '**/legacy/**', '**/uploads/**', '**/*.db', '**/__pycache__/**'],
    },
  },
})
