import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

const realApi = fileURLToPath(new URL('./src/renderer/src/app/api.ts', import.meta.url))
const fakeApi = fileURLToPath(new URL('./tests/unit/api-module.ts', import.meta.url))

/** Statt `window.minimap` die Fake-API aus `tests/unit/fake-api.ts`, für jeden Import von `app/api`. */
function fakeApiModule(): Plugin {
  return {
    name: 'minimap-fake-api',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source.endsWith('api')) return null
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
      return normalize(resolved?.id ?? '') === normalize(realApi) ? fakeApi : null
    }
  }
}

const normalize = (path: string): string => path.replaceAll('\\', '/').toLowerCase()

// Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
const exclude = [...configDefaults.exclude, '.claude/worktrees/**', '**/*.pty.test.ts']

export default defineConfig({
  test: {
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts'],
    projects: [
      {
        // Hauptprozess, Preload, gemeinsamer Code, Skripte und Testhilfen: ohne DOM.
        // Die Unit-Tests liegen unter tests/unit/ in der Struktur von src/ (technik/92).
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: [...exclude, 'tests/unit/renderer/**']
        }
      },
      {
        // Oberfläche: Stores, Logik und Komponenten in happy-dom (ADR 0010).
        plugins: [vue(), fakeApiModule()],
        define: { __MINIMAP_E2E__: 'false' },
        test: {
          name: 'dom',
          environment: 'happy-dom',
          // Je Worker einmal happy-dom statt je Datei; jede Datei bleibt in
          // ihrem eigenen VM-Kontext getrennt (ADR 0010).
          pool: 'vmThreads',
          include: ['tests/unit/renderer/**/*.test.ts'],
          exclude: [...exclude, 'tests/unit/renderer/**/*.ssr.test.ts'],
          setupFiles: ['./tests/unit/setup-dom.ts']
        }
      },
      {
        // Komponenten ohne DOM auf dem Server gerendert (`vue/server-renderer`), siehe
        // tests/unit/renderer/src/components/render.testutil.ts. Nur `*.ssr.test.ts`.
        plugins: [vue(), fakeApiModule()],
        define: { __MINIMAP_E2E__: 'false' },
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['tests/unit/renderer/**/*.ssr.test.ts'],
          exclude
        }
      }
    ],
    // Gemessene Abdeckung für die CRAP-Werte von fallow (codebase-quality/13). Nur `npm test` schaltet
    // sie ein (--coverage), damit ein direkter `vitest run <datei>` die Datei nicht mit Teilwerten
    // überschreibt (`npm test -- <datei>` tut es).
    // scripts/quality.mjs gibt coverage/coverage-final.json an fallow weiter. Nur das Istanbul-JSON,
    // keine Text- oder HTML-Tabelle: Sie wäre lang und hier kein Ziel.
    coverage: {
      provider: 'v8',
      reporter: ['json'],
      reportsDirectory: 'coverage',
      // Auch Dateien, die kein Test lädt; sie zählen dann als ungetestet statt geschätzt. Mit .vue:
      // Das Vue-Plugin der Projekte dom und ssr übersetzt die Komponenten, und die SSR-Tests (render.testutil.ts) laden
      // viele davon. Sie erreichen nur den Weg bis vor onMounted; Handler und Logik nach dem
      // Einhängen bleiben bei 0 %, bis Tests sie aufrufen.
      include: ['src/**/*.ts', 'src/**/*.vue', 'scripts/**/*.mjs']
    }
  }
})
