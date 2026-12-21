/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Prototipo accesible desde el preview del entorno (host externo).
  server: { host: true, allowedHosts: true },
  test: {
    // createClient se ejecuta al importar módulos: en tests basta un dummy.
    env: {
      VITE_SUPABASE_URL: 'http://localhost:54321',
      VITE_SUPABASE_KEY: 'test-anon-key',
    },
  },
})
