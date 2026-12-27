// Playwright-Trace je Fall (testarchitektur/73): Das Gerüst zeichnet jeden Fall in einem eigenen Abschnitt
// (`startChunk`/`stopChunk`) der App auf, die sich viele Fälle teilen, und behält ihn nur, wenn der Fall
// scheitert. Der Trace liegt dann als `trace.zip` neben `error-context.md` im Ordner des Falls unter
// MINIMAP_E2E_ARTIFACTS/playwright-<stufe>[-<teil>]/ (`outputName` in scripts/lib/e2e-plan.mjs) und steht im JSON-Bericht als Anhang `trace`.
// Startet ein Fall die App neu (`restartApp`), sichert `suspendCaseTrace` den Teil der alten App als
// `trace-1.zip`, `trace-2.zip` …; der Rest des Falls landet in `trace-<n>.zip`.
// Jeder Schritt ist nur ein Versuch: Ein Fehler der Aufzeichnung macht keinen Fall rot und verdeckt keinen.
import { rm } from 'node:fs/promises'

/**
 * Ob aufgezeichnet wird. Vorgabe an; `MINIMAP_E2E_TRACE=0` schaltet ab. Die Messungen (Stufe `latenz`,
 * MINIMAP_E2E_INBOX_BENCH) zeichnen nur auf Verlangen auf: Der Trace verfälscht die Zeiten. `wiederholung` (CI) löst
 * run.mjs auf: `0` im ersten Durchgang, `1` beim Wiederholen roter Fälle (scripts/lib/e2e-repeat.mjs).
 */
const setting = process.env.MINIMAP_E2E_TRACE ?? ''
export const traceEnabled =
  setting === ''
    ? process.env.MINIMAP_E2E_STAGE !== 'latenz' && process.env.MINIMAP_E2E_INBOX_BENCH !== '1'
    : setting !== '0'

/**
 * Der Trace hält je Schritt das DOM fest (`snapshots`), den Film des Fensters (`screenshots`) nur mit
 * `MINIMAP_E2E_TRACE=film`: Unter Last verzögerte der Film unter Windows die Meldung eines Renderer-Absturzes
 * an den Hauptprozess von 5 auf bis zu 15 s, und die Eigenschaft „Protokoll und Diagnose“ scheiterte (testarchitektur/73).
 */
const withFilm = setting === 'film'

/** Wie lange ein Schritt der Aufzeichnung dauern darf, etwa bei einem abgestürzten Hauptprozess. */
const stepTimeout = 15_000

/**
 * Zustand: ob in der laufenden App ein Abschnitt offen ist, welcher Fall läuft und welche Teile
 * er schon gesichert hat.
 * @type {{ open: boolean, testInfo: import('@playwright/test').TestInfo | undefined, parts: string[] }}
 */
const state = { open: false, testInfo: undefined, parts: [] }

/**
 * Ein Schritt mit Frist; ein Fehler wird gemeldet und ergibt `false`.
 * @param {string} what
 * @param {() => Promise<unknown>} step
 */
async function attempt(what, step) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  const late = new Promise((done) => {
    timer = setTimeout(() => done('timeout'), stepTimeout)
  })
  try {
    const outcome = await Promise.race([step().then(() => 'ok'), late])
    if (outcome === 'ok') return true
    console.warn(`[trace] ${what}: keine Antwort binnen ${stepTimeout / 1000} s.`)
    return false
  } catch (error) {
    console.warn(`[trace] ${what}: ${error instanceof Error ? error.message.split('\n')[0] : error}`)
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Nach dem Start einer App: beginnt die Aufzeichnung. `tracing.start` öffnet zugleich den ersten Abschnitt;
 * ihn übernimmt der laufende oder nächste Fall (so gehört der Start der App zum Trace des Falls).
 * @param {import('@playwright/test').ElectronApplication} app
 */
export async function startTracing(app) {
  state.open = false
  if (!traceEnabled) return
  state.open = await attempt('Aufzeichnung starten', () =>
    app.context().tracing.start({ screenshots: withFilm, snapshots: true })
  )
}

/**
 * Zu Beginn eines Falls: öffnet einen Abschnitt, falls nicht der Start der App schon einen offen hält.
 * @param {import('@playwright/test').ElectronApplication | undefined} app
 * @param {import('@playwright/test').TestInfo} testInfo
 */
export async function beginCaseTrace(app, testInfo) {
  state.testInfo = testInfo
  state.parts = []
  if (!traceEnabled || !app || state.open) return
  state.open = await attempt('Abschnitt beginnen', () => app.context().tracing.startChunk({ title: testInfo.title }))
}

/**
 * Bevor eine App mitten in einem Fall endet (`restartApp`): sichert ihren Abschnitt als Teil des Falls.
 * Endet die App ohne laufenden Fall (Abbau des Workers), verfällt der Abschnitt.
 * @param {import('@playwright/test').ElectronApplication} app
 */
export function suspendCaseTrace(app) {
  return saveCasePart(app.context())
}

/**
 * Für einen Fall, der absichtlich einen Rahmen der Seite hängen lässt (Endlosschleife in der HTML-Vorschau): Vor jeder
 * Aktion hält der Trace das DOM jedes Rahmens fest und wartet dabei auf den hängenden, bis die Aktion ihre Frist
 * verliert (gemessen mit „Fremde Inhalte ansehen“, testarchitektur/75). Sichert den bisherigen Abschnitt als Teil des Falls;
 * den Rest des Falls zeichnet er nicht auf, der nächste Fall wieder.
 * @param {import('@playwright/test').Page} page
 */
export function endCaseTraceBeforeHang(page) {
  return saveCasePart(page.context())
}

/** @param {import('@playwright/test').BrowserContext} context */
async function saveCasePart(context) {
  if (!state.open) return
  state.open = false
  const testInfo = state.testInfo
  if (!testInfo) return
  const path = testInfo.outputPath(`trace-${state.parts.length + 1}.zip`)
  if (await attempt('Teil sichern', () => context.tracing.stopChunk({ path }))) state.parts.push(path)
}

/**
 * Am Ende eines Falls: Scheiterte er, bleiben seine Teile und kommen als Anhang `trace` in den Bericht;
 * sonst wird alles verworfen.
 * @param {import('@playwright/test').ElectronApplication | undefined} app
 * @param {import('@playwright/test').TestInfo} testInfo
 * @param {boolean} failed
 */
export async function finishCaseTrace(app, testInfo, failed) {
  const parts = state.parts
  state.parts = []
  state.testInfo = undefined
  const open = state.open && app !== undefined
  state.open = false
  if (open) {
    const path = testInfo.outputPath(parts.length ? `trace-${parts.length + 1}.zip` : 'trace.zip')
    const step = failed ? () => app.context().tracing.stopChunk({ path }) : () => app.context().tracing.stopChunk()
    if ((await attempt('Abschnitt beenden', step)) && failed) parts.push(path)
  }
  if (!failed) {
    await Promise.all(parts.map((part) => rm(part, { force: true }).catch(() => {})))
    return
  }
  for (const path of parts) testInfo.attachments.push({ name: 'trace', contentType: 'application/zip', path })
}
