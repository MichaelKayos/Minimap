/**
 * Baut die Handyseite von Remote Control (remote-control/03) als eigenes Bündel, das der lokale HTTPS-Server aus
 * `out/phone` liefert (src/main/adapters/remote-control/page-files.ts). Getrennt von electron.vite.config.ts, damit der
 * Bericht über den Einstieg der App (scripts/quality/entry-report.mjs) eindeutig bleibt. Den Zielordner gibt
 * scripts/package/phone-bundle.mjs vor.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  root: fileURLToPath(new URL('./src/renderer/src/phone', import.meta.url)),
  plugins: [vue()],
  define: { __MINIMAP_E2E__: 'false', 'import.meta.env.MINIMAP_VERSION': JSON.stringify(version) },
  build: {
    emptyOutDir: true,
    // Die Richtlinie der Seite erlaubt kein `data:`, auch nicht für kleine Schriften und Bilder.
    assetsInlineLimit: 0,
    // Etwa 0,9 MB, fast alles davon die Texte der App in beiden Sprachen; der Server steht im selben WLAN.
    chunkSizeWarningLimit: 1200,
    modulePreload: { polyfill: false }
  }
})
