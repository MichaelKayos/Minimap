import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import type { InlineConfig } from 'vitest/node'
import { takeTurn } from './scripts/lib/machine-queue.mjs'
import { phoneUi } from './scripts/phone/nuxt-ui.ts'

// Tests importieren src, tests und fixtures über Aliase statt über ../../../../ (quality/35); gilt für jedes
// Projekt, auch in vitest.pty.config.ts. Dieselben Aliase stehen in tsconfig.base.json. `@clickdummy` ist die
// Clickdummy-Werkbank (scripts/clickdummy/, user-interface/14), wie in ihrer Vite-Konfiguration.
export const resolveAlias = {
  alias: {
    ...Object.fromEntries(
      ['src', 'tests', 'fixtures', 'scripts'].map((dir) => [
        `@${dir}`,
        fileURLToPath(new URL(`./${dir}`, import.meta.url))
      ])
    ),
    '@clickdummy': fileURLToPath(new URL('./scripts/clickdummy', import.meta.url))
  }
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

/** Die Tests der Clickdummy-Werkbank: eigenes Projekt `clickdummy`, nicht `node`. */
const clickdummyTests = 'tests/unit/scripts/clickdummy/**/*.test.ts'

// Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
const exclude = [...configDefaults.exclude, '.claude/worktrees/**', '**/*.pty.test.ts']

// Tests mit vielen echten Dateizugriffen und Prozessstarts: eigenes Projekt `node-io` mit längeren Fristen, überall
// (infrastructure/24; vorher nur in der CI, lokal liefen sie unter Last in die 5 s). Auf Windows-Runnern konkurrierten sie um
// Dateizugriffe und Prozessstarts; dort (`MINIMAP_SERIAL_IO=1`) laufen sie nach den anderen mit einem Worker.
// `setup/setup` und `workflow/templates` legen den ganzen Vorlagensatz mit `fsync` an.
const ioSuites = [
  'scripts/pr-image',
  'scripts/typecheck-parts',
  'scripts/typecheck-vue',
  'scripts/worktree-modules.platform',
  'adapters/app-data/interaction-store-recovery',
  'adapters/event-journal/journal',
  'adapters/agent-api-door/door.platform',
  'adapters/agent-api-door/pipe-access.platform',
  'adapters/pipe-lines.platform',
  'adapters/node-files/export-file.platform',
  'adapters/extension-tools/build',
  'adapters/extension-tools/server',
  'adapters/mcp-client/client.platform',
  'app/account-folders',
  'app/mcp-server-mode.platform',
  'app/minimap-cli-process.platform',
  'app/extension-tools-gateway',
  'adapters/sqlite/conformance',
  'adapters/sqlite/work-contexts',
  'adapters/sqlite/work-context-revisions',
  'adapters/sqlite/work-context-access',
  'agent-inbox/claims',
  'agent-inbox/claims-bundles',
  'agent-inbox/claims-lifecycle',
  'agent-inbox/dispatch-bundles',
  'agent-inbox/delivery-control',
  'adapters/app-data/folder-data',
  'agent-inbox/delivery-crash',
  'adapters/app-data/chat-history-crash',
  'agent-inbox/publication',
  'agent-inbox/thread-writer',
  'app/sandbox-deletion-parts',
  'app/session-migration',
  'explorer/watch',
  'interaction-frame/document-adoption-io',
  'ipc/plugins/canvas/library/routes',
  'ipc/plugins/interactions/parts.codex.platform',
  'ipc/plugins/interactions/parts.two-sessions',
  'app/trigger-restart.real-git',
  'git/checkout-state.real-git.platform',
  'ipc/plugins/git/events.real-git',
  'ipc/routes/studio',
  'releases/releases.real-folder',
  'sandbox/changes.real-git.platform',
  'sandbox/create.real-git.platform',
  'sandbox/delete.platform',
  'sandbox/remainders',
  'sandbox/sandboxes',
  'settings/layer.two-processes',
  'setup/setup',
  'studio/handoff-results',
  'work-contexts/work-contexts',
  'workflow/import-existing',
  'workflow/templates',
  'workflows/monitor/wertstrom',
  'workflows/project-workflows',
  'workflows/pull-workspace.real-git'
].map((suite) => `tests/unit/${suite.startsWith('scripts/') ? '' : 'main/'}${suite}.test.ts`)

// Ohne MINIMAP_TEST_WORKERS lokal höchstens die Hälfte der Kerne (infrastructure/24): Mit der Vorgabe von Vitest (alle Kerne
// bis auf einen) und mehreren Sessions zugleich scheiterten Worker schon beim Start, und Tests liefen in ihre Fristen.
// In der CI (`CI` gesetzt) gilt die Vorgabe von Vitest: Dort läuft nur dieser Lauf.
function testWorkerLimit(value: string | undefined): number | undefined {
  if (value === undefined) return process.env['CI'] ? undefined : Math.max(1, Math.floor(availableParallelism() / 2))
  const limit = Number(value)
  if (/\D/.test(value) || !Number.isSafeInteger(limit) || limit < 1) {
    throw new Error('MINIMAP_TEST_WORKERS muss eine positive ganze Zahl sein')
  }
  return limit
}

/**
 * Ob nur die Plattform-Suite gewählt ist (`--project platform`, testarchitektur/103). Ihre Dateien gehören schon zu `node`
 * und `node-io`; das Projekt gibt es darum nur auf Wunsch, sonst liefe jede von ihnen zweimal.
 */
function isPlatformRun(argv: readonly string[]): boolean {
  return argv.some((arg, at) => arg === '--project=platform' || (arg === '--project' && argv[at + 1] === 'platform'))
}

/** Ob Vitest nur einen Teil der Testdateien fährt (`--shard=1/3` oder `--shard 1/3`). */
function isShardRun(argv: readonly string[]): boolean {
  return argv.some((arg) => arg === '--shard' || arg.startsWith('--shard='))
}

/**
 * Tests, deren Ergebnis vom echten Betriebssystem abhängt (testarchitektur/103): `*.platform.test.ts`. Unter Windows und
 * macOS läuft davon nur diese Suite, unter Linux läuft jede Datei in `node` oder `node-io` mit. Was nach dem System
 * überspringt, muss hinein; das prüft `tests/lint/plattform-suite.test.ts`. Fristen wie `node-io`: Die Suite liest und
 * schreibt echte Dateien und startet Prozesse.
 */
const platformSuite = {
  resolve: resolveAlias,
  test: {
    name: 'platform',
    environment: 'node' as const,
    include: ['tests/unit/**/*.platform.test.ts'],
    exclude,
    testTimeout: 15_000,
    hookTimeout: 20_000
  }
}

/**
 * Auch ein direktes `npx vitest run …` wartet, bis auf dem Rechner Platz ist (infrastructure/46). Nur ein einmaliger Lauf:
 * Die Beobachtung (`test:watch`) und ein Editor hielten den Platz sonst, solange sie offen sind.
 */
function queued(argv: readonly string[]): Plugin {
  return {
    name: 'minimap-warteschlange',
    async configResolved() {
      if (argv.includes('run') || argv.includes('--run'))
        await takeTurn(argv.includes('--coverage') ? 'test' : 'vitest')
    }
  }
}

export default defineConfig({
  plugins: [queued(process.argv)],
  // Die PTY-Suite importiert nur resolveAlias und liest das Worker-Limit darum nicht.
  get test(): InlineConfig {
    const maxWorkers = testWorkerLimit(process.env['MINIMAP_TEST_WORKERS'])
    const serial = process.env['MINIMAP_SERIAL_IO'] === '1'
    const shard = isShardRun(process.argv)
    return {
      ...(maxWorkers === undefined ? {} : { maxWorkers }),
      // Ein vergessenes `.only` lässt den Lauf scheitern, auch ohne gesetztes CI.
      allowOnly: false,
      // Fristen ausdrücklich statt stiller Vorgaben (testing/61), gleich den Vorgaben von Vitest: Ein Unit-Test,
      // der länger als 5 s braucht, ist ein Befund, keine Frage der Frist. Hooks legen oft Ordner, Profile oder
      // Datenbanken an und haben das Doppelte. Ein Test mit echten Prozessen nennt seine Frist selbst.
      testTimeout: 5_000,
      hookTimeout: 10_000,
      // Am Ende: welche Tests übersprungen wurden und warum.
      reporters: ['default', './tests/skipped-reporter.ts'],
      projects: [
        ...(isPlatformRun(process.argv) ? [platformSuite] : []),
        {
          // Hauptprozess, Preload, gemeinsamer Code, Skripte und Testhilfen: ohne DOM.
          // Die Unit-Tests liegen unter tests/unit/ in der Struktur von src/ (testing/18).
          resolve: resolveAlias,
          test: {
            name: 'node',
            environment: 'node',
            include: ['tests/**/*.test.ts', 'tests/type-model/*.test.mjs'],
            exclude: [...exclude, 'tests/unit/renderer/**', 'tests/lint/**', clickdummyTests, ...ioSuites]
          }
        },
        {
          resolve: resolveAlias,
          test: {
            name: 'node-io',
            environment: 'node',
            include: ioSuites,
            exclude,
            ...(serial ? { sequence: { groupOrder: 1 }, maxWorkers: 1 } : {}),
            // Eigene Fristen: Unter Windows kostet jeder Dateizugriff einige (lokal gemessen 2 bis 5) Millisekunden,
            // `fsync` mehr, und diese Suites machen je Test Hunderte davon (Messung in testing/61: ein Auftrag samt
            // Anspruch weit über 100 Zugriffe). Einzeln liefen sie in der CI in 0,5 bis 6 s je Datei; die Fristen
            // geben Raum für einen langsamen Runner oder einen belasteten Rechner, nicht für Warten.
            testTimeout: 15_000,
            hookTimeout: 20_000
          }
        },
        {
          // Regeln für den Quelltext (tests/lint/): Sie starten ESLint und dauern lange, darum ein
          // eigenes Projekt. `check:fast` lässt es aus, `npm test` und `check` führen es aus
          // (infrastructure/26).
          resolve: resolveAlias,
          test: {
            name: 'lint',
            environment: 'node',
            // Ein gemeinsamer Prozess lädt ESLint, Plugins und den IPC-Vertrag einmal.
            // Die Proben verwenden getrennte Dateinamen und ändern die Konfiguration nicht.
            isolate: false,
            maxWorkers: 1,
            // Typbasiertes ESLint über alle TypeScript-Projekte braucht mehr als die Vorgabe von Node; unter macOS brach
            // der gemeinsame Prozess sonst am Heap ab (wie `lint:eslint`).
            execArgv: ['--max-old-space-size=6144'],
            // Vitest verlangt je Gruppe dieselbe Workerzahl. Gruppe 1 ist für node-io reserviert.
            sequence: { groupOrder: 2 },
            include: ['tests/lint/**/*.test.ts'],
            exclude
          }
        },
        {
          // Oberfläche: Komponenten und alles, was ein DOM braucht, in happy-dom (ADR 0010). Die Handyseite benutzt
          // Nuxt UI, dessen Komponenten erst sein Plugin vollständig macht (remote-control/132).
          plugins: [vue(), phoneUi(), fakeApiModule()],
          resolve: resolveAlias,
          define: { __MINIMAP_E2E__: 'false' },
          test: {
            name: 'dom',
            environment: 'happy-dom',
            // `threads` ohne Isolation (infrastructure/27): Die Dateien eines Workers teilen sich happy-dom und die
            // geladenen Module. Mit Isolation bekam jede Datei einen eigenen Worker samt happy-dom, und das Anlegen
            // kostete mehr als die Tests: unter Volllast mit 8 Workern 1461 s, ohne Isolation 173 s. Was eine Datei
            // sonst erben würde, setzt `setup-dom.ts` zurück; nach jeder Datei räumt es den Speicher auf (Spitze 3,1
            // statt 6,8 GB, mit Isolation 1,8 GB). `vmThreads` war verworfen: über 4,6 GB, weil die VM-Kontexte der
            // Dateien nicht freigegeben werden (infrastructure/25, ADR 0010).
            pool: 'threads',
            isolate: false,
            include: ['tests/unit/renderer/**/*.test.ts'],
            exclude: [...exclude, 'tests/unit/renderer/**/*.ssr.test.ts', 'tests/unit/renderer/**/*.node.test.ts'],
            setupFiles: ['./tests/unit/setup-dom.ts']
          }
        },
        {
          // Reine Logik der Oberfläche (Module neben Komponenten, Stores ohne DOM): `*.node.test.ts` ohne happy-dom
          // (infrastructure/24). Das Anlegen von happy-dom je Datei kostete mehr als die Tests selbst: Dieselben 60 Dateien
          // brauchten unter Last etwa 45 s in `dom` und 11 s in `node`. Ohne `setup-dom.ts`: Fake-API und Sprache je
          // Test hätten die Laufzeit verdoppelt (241 Dateien unter Last 114 s statt 66 s). Eine Datei hat damit eine
          // Fake-API für alle ihre Tests; braucht sie je Test eine frische, setzt sie sie in ihrem `beforeEach`.
          plugins: [vue(), fakeApiModule()],
          resolve: resolveAlias,
          define: { __MINIMAP_E2E__: 'false' },
          test: {
            name: 'renderer-node',
            environment: 'node',
            include: ['tests/unit/renderer/**/*.node.test.ts'],
            exclude,
            // Ohne Isolation (infrastructure/27): Die Dateien eines Workers teilen sich die geladenen Module, statt sie je
            // Datei neu auszuwerten (Importe waren 78 % der Zeit). `setup-renderer-node.ts` gibt jeder Datei den
            // Zustand, den sie mit eigenem Worker hätte.
            isolate: false,
            setupFiles: ['./tests/unit/setup-renderer-node.ts']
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
        },
        {
          // Das Kit der Clickdummy-Werkbank (user-interface/14) in happy-dom, ohne die Fake-API von `dom`: Die Komponenten
          // lesen wie im Browser `window.minimap`, das `mountClickdummy` aus dem falschen Transport setzt.
          plugins: [vue()],
          resolve: resolveAlias,
          define: { __MINIMAP_E2E__: 'false' },
          test: {
            name: 'clickdummy',
            environment: 'happy-dom',
            include: [clickdummyTests],
            exclude
          }
        }
      ],
      // Gemessene Abdeckung für die CRAP-Werte von fallow (quality/19). Nur `npm test` (und damit `check`) und in der CI
      // `test:shard` mit `test:merge` schalten sie ein (--coverage); `check:fast`, `test:watch` und ein direkter `vitest run <datei>` laufen ohne, damit sie die Datei nicht mit Teilwerten
      // überschreibt (`npm test -- <datei>` tut es).
      // scripts/quality/quality.mjs gibt coverage/coverage-final.json an fallow weiter. Nur das Istanbul-JSON,
      // keine Text- oder HTML-Tabelle: Sie wäre lang und hier kein Ziel.
      coverage: {
        provider: 'v8',
        reporter: ['json'],
        reportsDirectory: 'coverage',
        // Auch nach einem roten Test: Sonst fehlt coverage-final.json, und `npm run quality` prüft CRAP still nicht
        // (infrastructure/24).
        reportOnFailure: true,
        // Auch Dateien, die kein Test lädt; sie zählen dann als ungetestet statt geschätzt. Mit .vue:
        // Das Vue-Plugin der Projekte dom und ssr übersetzt die Komponenten, und die SSR-Tests (render.testutil.ts) laden
        // viele davon. Sie erreichen nur den Weg bis vor onMounted; Handler und Logik nach dem
        // Einhängen bleiben bei 0 %, bis Tests sie aufrufen.
        include: ['src/**/*.ts', 'src/**/*.vue', 'scripts/**/*.mjs'],
        // Untergrenze für den übertragbaren Kern (quality/31). Stand 8.12.: shared 87,5 %
        // Anweisungen und 86,0 % Zweige, main/ports 87,5 % und 90,0 %. Die Schwellen liegen darunter,
        // damit die Abdeckung nur durch Tests, nicht durch Zufall unter die Grenze fällt.
        // Nicht in einem Teil (`--shard`, `npm run test:shard`, testarchitektur/72): Er misst nur seinen Ausschnitt und läge
        // unter jeder Schwelle. Die Schwellen prüft der Lauf, der die Teile zusammenführt (`npm run test:merge`).
        ...(shard
          ? {}
          : {
              thresholds: {
                'src/shared/**': { statements: 85, branches: 80 },
                'src/main/ports/**': { statements: 85 }
              }
            })
      }
    }
  }
})
