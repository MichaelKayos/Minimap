/**
 * Die Vite-Konfiguration der Clickdummy-Werkbank (user-interface/14): `npm run clickdummy -- <bereich>/<thema>` startet
 * damit einen Dev-Server mit Neuladen für `.scratch/<bereich>/prototype/<thema>/main.ts`. Den Einstieg wählt
 * scripts/clickdummy/serve.mjs und gibt ihn in MINIMAP_CLICKDUMMY_ENTRY weiter. Wie `npm run dev:web`
 * (vite.config.web.ts): falscher Transport, kein Hauptprozess, dieselbe CSP wie die App. `npm run clickdummy:build`
 * (build.mjs, user-interface/16) baut damit eine einzige Datei `dist/clickdummy.html` (single-file.ts), ohne CSP.
 */
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { contentSecurityPolicy } from '../lib/app-csp.mjs'
import { scopedShikiLanguages } from './scoped-deps.ts'
import { singleFile } from './single-file.ts'
import { sizeReport } from './size-report.ts'

const here = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../..', import.meta.url))
const at = (folder: string): string => fileURLToPath(new URL(`../../${folder}`, import.meta.url))

/**
 * Hängt den Einstieg des Clickdummys an index.html an, vor Vites eigener Auswertung: Nur so bündelt der Build ihn.
 * Der Dev-Server lädt ihn über `/@fs/`, der Build relativ zu diesem Ordner.
 */
function clickdummyEntry(entry: string, command: 'serve' | 'build'): Plugin {
  const src =
    command === 'serve'
      ? `/@fs/${entry.replaceAll('\\', '/').replace(/^\//, '')}`
      : relative(here, entry).replaceAll('\\', '/')
  return {
    name: 'minimap-clickdummy-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{ tag: 'script', attrs: { type: 'module', src }, injectTo: 'body' }]
    }
  }
}

const entry = process.env['MINIMAP_CLICKDUMMY_ENTRY']
if (!entry) throw new Error('Kein Clickdummy gewählt: npm run clickdummy -- <bereich>/<thema>')

export default defineConfig(({ command }) => ({
  root: here,
  plugins: [vue(), scopedShikiLanguages(), clickdummyEntry(entry, command), singleFile(), sizeReport()],
  // Dieselben Aliase wie die Tests (tsconfig.base.json); `@clickdummy` ist das Kit.
  resolve: {
    alias: { '@src': at('src'), '@tests': at('tests'), '@fixtures': at('fixtures'), '@clickdummy': here }
  },
  define: { __MINIMAP_E2E__: 'false' },
  worker: { format: 'es', plugins: () => [scopedShikiLanguages(), sizeReport()] },
  server: {
    host: '127.0.0.1',
    // 5173 und 5174 gehören der Dev-App und `dev:web`; ist 5175 belegt, nimmt Vite den nächsten freien.
    port: 5175,
    headers: { 'Content-Security-Policy': contentSecurityPolicy(repo) },
    // Clickdummy, Kit und Beispieldaten liegen außerhalb dieses Ordners.
    fs: { allow: [repo] }
  }
}))
