// Playwright für die E2E-Suite. tests/e2e/run.mjs startet sie je Stufe in einem
// eigenen Testprofil und setzt dafür MINIMAP_E2E_ROOT und MINIMAP_E2E_STAGE.
import { defineConfig } from '@playwright/test'
import { join } from 'node:path'

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
const stage = process.env.MINIMAP_E2E_STAGE ?? 'fake'
const timedInbox = process.env.MINIMAP_E2E_INBOX_BENCH === '1' && ['win32', 'darwin'].includes(process.platform)
// Journeys nach Jobs unter jobs/<NN>-<job>/ und Eigenschaften ohne Auslöser unter eigenschaften/
// (docs/e2e-teststrategie.md). Playwright fährt sie alphabetisch nach Pfad: eigenschaften/ zuerst,
// darin erstes-fenster.e2e.mjs mit dem ersten Fenster des Laufs (`stageSpecs` in scripts/lib/e2e-plan.mjs).
const fakeSpecs = [/[\\/]e2e[\\/]jobs[\\/].+\.e2e\.mjs$/, /[\\/]e2e[\\/]eigenschaften[\\/][^\\/]+\.e2e\.mjs$/]
/** Welche Specs zu welcher Stufe gehören. Die Sprach-Stufen laufen ohne festgenagelte Sprache (Feinschliff 21). */
const specs = {
  fake: timedInbox
    ? [...fakeSpecs, /[\\/]e2e[\\/]messen[\\/]inbox[\\/]agent-inbox-(?:last|ansichten)\.e2e\.mjs$/]
    : fakeSpecs,
  real: /[\\/]e2e[\\/]real[\\/][^\\/]+\.e2e\.mjs$/,
  sprache: /[\\/]e2e[\\/]sprache[\\/](?:einstellungen|gemerkt)\.e2e\.mjs$/,
  englisch: /[\\/]e2e[\\/]sprache[\\/]englisch\.e2e\.mjs$/,
  // Messung der Eingabe-Latenz, nur auf Verlangen (terminal/62).
  latenz: /[\\/]e2e[\\/]messen[\\/][^\\/]+\.e2e\.mjs$/
}[stage]
if (!specs) throw new Error(`Unbekannte Stufe: ${stage}`)
// MINIMAP_E2E_GREP: nur Fälle, deren Titel den Text enthält, etwa um einen Fall oft zu wiederholen.
const grep = process.env.MINIMAP_E2E_GREP
  ? new RegExp(process.env.MINIMAP_E2E_GREP.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  : undefined

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: specs,
  ...(grep ? { grep } : {}),
  // Fälle mit `@nur-windows` gibt es auf anderen Systemen nicht: Sie stehen dort nicht in der Fallliste, gegen die
  // run.mjs den Lauf prüft, statt als übersprungen den Lauf scheitern zu lassen (testarchitektur/69).
  ...(process.platform === 'win32' ? {} : { grepInvert: /@nur-windows/ }),
  // Eine App, ein Fenster vorn: Die Fälle laufen nacheinander in einem Worker.
  workers: 1,
  fullyParallel: false,
  // Ein vergessenes `test.only` lässt den Lauf scheitern.
  forbidOnly: true,
  retries: 0,
  // Eine Eigenschaft hat 45 s, eine Journey unter jobs/ 120 s (setzt `minimapTest` in support/harness.mjs).
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // Je Stufe und Teil ein eigener Ordner (run.mjs, `outputName` in scripts/lib/e2e-plan.mjs): Playwright leert ihn zu
  // Beginn jedes Laufs und löschte sonst Traces und `error-context.md` der anderen Stufen und gleichzeitigen Teile.
  outputDir:
    process.env.MINIMAP_E2E_OUTPUT ?? join(process.env.MINIMAP_E2E_ARTIFACTS ?? join(root, 'artifacts'), 'playwright'),
  // result.json prüft run.mjs gegen die Fallliste derselben Auswahl (--list): Jeder Fall ist bestanden, nur test.fixme nicht.
  reporter: [['list'], ['json', { outputFile: join(root, 'result.json') }]]
})
