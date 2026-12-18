import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Les appels /api sont relayés au serveur Express : pas de CORS ni d'URL en dur en développement
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    // Deux pages compilées séparément : le site des élèves et l'administration (/admin/)
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
      },
    },
  },
})
