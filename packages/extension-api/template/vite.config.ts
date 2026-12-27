/**
 * Baut die Erweiterung zu fertigen ESM-Bündeln (Q15): `dist/renderer.js` fürs Fenster und `dist/main.js` für den
 * Erweiterungs-Host. `vue`, `pinia` und `@minimap/extension-api` kommen vom Host (Q14) und bleiben Importe; Module von
 * Node nur im Haupt-Teil.
 */
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    target: 'es2023',
    lib: {
      entry: { renderer: 'src/renderer.ts', main: 'src/main.ts' },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`
    },
    rolldownOptions: {
      external: ['vue', 'pinia', '@minimap/extension-api', /^node:/]
    }
  }
})
