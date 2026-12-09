import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  // CommonJS, weil ein Preload-Skript in der Sandbox kein ES-Modul sein darf.
  preload: {
    build: {
      // In der Sandbox gibt es kein require für Pakete: Valibot muss mit hinein.
      externalizeDeps: { exclude: ['valibot'] },
      rollupOptions: {
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    plugins: [vue()],
    // Nur der E2E-Build gibt Tests Zugriff auf xterm.js (tests/e2e/build/electron.vite.config.ts).
    define: { __MINIMAP_E2E__: 'false' },
    // Der Arbeits-Thread der Vorschau lädt Sprachen erst bei Bedarf.
    worker: { format: 'es' }
  }
})
