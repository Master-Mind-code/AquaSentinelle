import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// La console est servie par FastAPI sous /console (DEC-18).
// En développement, /api est relayé vers l'API FastAPI locale.
export default defineConfig({
  base: '/console/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Photos des observations et signalements, servies par les routes Jinja avec la même session.
      '/operateur': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    // Aucune carte de source en production (M6) : servies sous /console, elles exposeraient le code source.
    // Pour déboguer un build : `vite build --sourcemap hidden` (fichiers .map locaux, jamais référencés ni déployés).
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Bibliothèques stables dans des fichiers séparés : mieux mis en cache entre deux déploiements.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'leaflet', test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/ },
            { name: 'ui', test: /node_modules[\\/](radix-ui|@radix-ui|@floating-ui|sonner|lucide-react)[\\/]/ },
            { name: 'donnees', test: /node_modules[\\/]@tanstack[\\/]/ },
          ],
        },
      },
    },
  },
})
