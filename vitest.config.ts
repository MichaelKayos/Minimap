import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

// Tests importieren src, tests und fixtures über Aliase statt über ../../../../ (codebase-quality/81); gilt für jedes
// Projekt, auch in vitest.pty.config.ts. Dieselben Aliase stehen in tsconfig.base.json.
export const resolveAlias = {
  alias: Object.fromEntries(
    ['src', 'tests', 'fixtures'].map((dir) => [`@${dir}`, fileURLToPath(new URL(`./${dir}`, import.meta.url))])
  )
}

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
      return isRealApi(resolved?.id) ? fakeApi : null
    }
  }
}

const normalize = (path: string): string => path.replaceAll('\\', '/').toLowerCase()
const isRealApi = (id: string | undefined): boolean => normalize(id ?? '') === normalize(realApi)

// Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
const exclude = [...configDefaults.exclude, '.claude/worktrees/**', '**/*.pty.test.ts']

export default defineConfig({
  test: {
    // Ein vergessenes `.only` lässt den Lauf scheitern, auch ohne gesetztes CI.
    allowOnly: false,
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts'],
    projects: [
      {
        // Hauptprozess, Preload, gemeinsamer Code, Skripte und Testhilfen: ohne DOM.
        // Die Unit-Tests liegen unter tests/unit/ in der Struktur von src/ (technik/92).
        resolve: resolveAlias,
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: [...exclude, 'tests/unit/renderer/**', 'tests/lint/**']
        }
      },
      {
        // Regeln für den Quelltext (tests/lint/): Sie starten ESLint und dauern lange, darum ein
        // eigenes Projekt. `check:fast` lässt es aus, `npm test` und `check` führen es aus
        // (codebase-quality/73).
        resolve: resolveAlias,
        test: {
          name: 'lint',
          environment: 'node',
          include: ['tests/lint/**/*.test.ts'],
          exclude
        }
      },
      {
        // Oberfläche: Stores, Logik und Komponenten in happy-dom (ADR 0010).
        plugins: [vue(), fakeApiModule()],
        resolve: resolveAlias,
        define: { __MINIMAP_E2E__: 'false' },
        test: {
          name: 'dom',
          environment: 'happy-dom',
          // `threads` mit der Vorgabe `isolate`: Jede Datei bekommt ihren eigenen happy-dom und
          // gibt ihn danach frei. `vmThreads` (einmal happy-dom je Worker) war um 15 s schneller,
          // wuchs aber auf über 4,6 GB, weil die VM-Kontexte der Dateien nicht freigegeben werden;
          // `vmMemoryLimit` und weniger Worker (`--maxWorkers=3`) hielten es nicht unter 4 GB
          // (codebase-quality/72, ADR 0010). Gemessen: Spitze 2,3 GB, 56 s auf 8 Kernen und 7 GB.
          pool: 'threads',
          include: ['tests/unit/renderer/**/*.test.ts'],
          exclude: [...exclude, 'tests/unit/renderer/**/*.ssr.test.ts'],
          setupFiles: ['./tests/unit/setup-dom.ts']
        }
      },
      {
        // Komponenten ohne DOM auf dem Server gerendert (`vue/server-renderer`), siehe
        // tests/unit/renderer/src/components/render.testutil.ts. Nur `*.ssr.test.ts`.
        plugins: [vue(), fakeApiModule()],
        resolve: resolveAlias,
        define: { __MINIMAP_E2E__: 'false' },
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['tests/unit/renderer/**/*.ssr.test.ts'],
          exclude
        }
      }
    ],
    // Gemessene Abdeckung für die CRAP-Werte von fallow (codebase-quality/13). Nur `npm test` (und damit `check`) schaltet
    // sie ein (--coverage); `check:fast`, `test:watch` und ein direkter `vitest run <datei>` laufen ohne, damit sie die Datei nicht mit Teilwerten
    // überschreibt (`npm test -- <datei>` tut es).
    // scripts/quality/quality.mjs gibt coverage/coverage-final.json an fallow weiter. Nur das Istanbul-JSON,
    // keine Text- oder HTML-Tabelle: Sie wäre lang und hier kein Ziel.
    coverage: {
      provider: 'v8',
      reporter: ['json'],
      reportsDirectory: 'coverage',
      // Auch Dateien, die kein Test lädt; sie zählen dann als ungetestet statt geschätzt. Mit .vue:
      // Das Vue-Plugin der Projekte dom und ssr übersetzt die Komponenten, und die SSR-Tests (render.testutil.ts) laden
      // viele davon. Sie erreichen nur den Weg bis vor onMounted; Handler und Logik nach dem
      // Einhängen bleiben bei 0 %, bis Tests sie aufrufen.
      include: ['src/**/*.ts', 'src/**/*.vue', 'scripts/**/*.mjs'],
      // Untergrenze für den übertragbaren Kern (codebase-quality/68). Stand 8.12.: shared 87,5 %
      // Anweisungen und 86,0 % Zweige, main/ports 87,5 % und 90,0 %. Die Schwellen liegen darunter,
      // damit die Abdeckung nur durch Tests, nicht durch Zufall unter die Grenze fällt.
      thresholds: {
        'src/shared/**': { statements: 85, branches: 80 },
        'src/main/ports/**': { statements: 85 }
      }
    }
  }
})
