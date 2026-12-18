import { manualPlugin } from './scripts/manual/plugin'
/**
 * `npm run dev:web`: die Oberfläche in einem normalen Browser, mit dem falschen
 * Transport und festen Beispieldaten (tests/web/, testing/16). Gedacht für den
 * Rauchtest in Chromium und WebKit, nicht als zweite Fassung der App: Es gibt
 * keinen Hauptprozess.
 */
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { contentSecurityPolicy } from './scripts/lib/app-csp.mjs'

const repo = fileURLToPath(new URL('.', import.meta.url))
const renderer = fileURLToPath(new URL('./src/renderer', import.meta.url))
const entry = fileURLToPath(new URL('./tests/web/entry.ts', import.meta.url))

/** Lädt vor `src/main.ts` den Einstieg, der `window.minimap` setzt; er lädt `main.ts` danach selbst. */
function webEntry(): Plugin {
  return {
    name: 'minimap-web-entry',
    transformIndexHtml: (html) =>
      // Nach einem Neustart hängt Vite `?t=…` an; der Einstieg muss trotzdem davor.
      html.replace(/src="\/src\/main\.ts(\?[^"]*)?"/, `src="/@fs/${entry.replaceAll('\\', '/').replace(/^\//, '')}"`)
  }
}

export default defineConfig({
  root: renderer,
  plugins: [vue(), manualPlugin(), webEntry()],
  define: { __MINIMAP_E2E__: 'false' },
  // Die Beispieldaten unter tests/web/ nehmen Hilfen aus tests/fakes/, die über die Aliase der Tests importieren.
  resolve: { alias: { '@src': `${repo}src`, '@tests': `${repo}tests`, '@fixtures': `${repo}fixtures` } },
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    headers: { 'Content-Security-Policy': contentSecurityPolicy(repo) },
    // Der Einstieg und die Testhilfen liegen außerhalb von src/renderer.
    fs: { allow: [repo] }
  }
})
