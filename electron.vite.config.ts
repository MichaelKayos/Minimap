import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  // CommonJS, weil ein Preload-Skript in der Sandbox kein ES-Modul sein darf.
  preload: {
    build: {
      rollupOptions: {
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    plugins: [vue()],
    // Der Arbeits-Thread der Vorschau lädt Sprachen erst bei Bedarf.
    worker: { format: 'es' }
  }
})
