/**
 * `npm run dev:web`: die Oberfläche in einem normalen Browser, mit dem falschen
 * Transport und festen Beispieldaten (tests/web/, technik/85). Gedacht für den
 * Rauchtest in Chromium und WebKit, nicht als zweite Fassung der App: Es gibt
 * keinen Hauptprozess.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

const repo = fileURLToPath(new URL('.', import.meta.url))
const renderer = fileURLToPath(new URL('./src/renderer', import.meta.url))
const entry = fileURLToPath(new URL('./tests/web/entry.ts', import.meta.url))

/** Die CSP aus index.html, damit sie auch hier als Header gilt und nicht nur als meta-Element. */
function contentSecurityPolicy(): string {
  const html = readFileSync(`${renderer}/index.html`, 'utf8')
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1]
  if (!policy) throw new Error('Keine Content-Security-Policy in src/renderer/index.html.')
  return policy
}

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
  plugins: [vue(), webEntry()],
  define: { __MINIMAP_E2E__: 'false' },
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    headers: { 'Content-Security-Policy': contentSecurityPolicy() },
    // Der Einstieg und die Testhilfen liegen außerhalb von src/renderer.
    fs: { allow: [repo] }
  }
})
