// Fehler im Protokoll je Fall (testarchitektur/75): Das Gerüst (harness.mjs) gibt jede Konsolenzeile von Hauptprozess und
// Oberfläche hierher. Ein Fehler des Loggers im Hauptprozess (`level: "error"`) und ein Konsolenfehler oder
// `pageerror` einer App-Seite (`app://`) lassen den Fall am Ende scheitern, außer er erwartet ihn:
//
//   expectMainError({ operation: 'In den Papierkorb', message: /EACCES/ })  // muss auftreten
//   expectRendererError({ message: /404.*package\.json/ })                  // muss auftreten
//   allowMainError({ operation: 'Fenster laden', reason: '…' })             // darf auftreten
//
// Fehler zwischen zwei Fällen (Start der App, `beforeAll`) zählen zum nächsten. Meldungen fremder Inhalte
// (HTML-Vorschau, Gäste des Studios) und der Aufzeichnung (`blob:` in der CSP) zählen nicht.
// `MINIMAP_E2E_ERRORS=warn` meldet nur, für den Übergang.
// Die reine Logik steht in scripts/lib/e2e-log-errors.mjs.
import {
  carriedPastSkippedCase,
  fromApp,
  judgeErrors,
  parseMainLine,
  rendererError,
  verdictMessage
} from '../../../scripts/lib/e2e-log-errors.mjs'
import { traceEnabled } from './trace.mjs'

/** Nur melden statt scheitern lassen. */
export const errorsOnlyWarn = process.env.MINIMAP_E2E_ERRORS === 'warn'

/**
 * Die Fehler und Erwartungen des laufenden Falls; zwischen zwei Fällen sammeln sich die Fehler für den nächsten.
 * @type {{ inCase: boolean, errors: import('../../../scripts/lib/e2e-log-errors.mjs').LoggedError[], expectations: import('../../../scripts/lib/e2e-log-errors.mjs').ErrorExpectation[] }}
 */
const state = { inCase: false, errors: [], expectations: [] }

/** Fehlte `claude`, als die Pause vor dem nächsten Fall begann (`noteClaudeBetweenCases`)? */
let claudeWasMissing = false

/** Hat die laufende App das fehlende `claude` schon gemeldet? Sie meldet nur den ersten Fehler einer Reihe. */
let missingClaudeLogged = false

/**
 * Der Fehler der Abfrage ohne `claude`, wie ihn die nachgebaute Plattform auf jedem System meldet
 * (tests/fakes/platform.ts). Der ganze Text: Ein bloßes `ENOENT` träfe auch eine fehlende Datei.
 */
const missingClaude = { operation: 'Status der Sessions abfragen', message: 'spawn claude ENOENT' }

/** @param {import('../../../scripts/lib/e2e-log-errors.mjs').LoggedError} error */
function record(error) {
  state.errors.push(state.inCase ? error : { ...error, beforeCase: true })
}

/**
 * Eine Konsolenzeile des Hauptprozesses; gibt ihre Stufe für die Ausgabe zurück.
 * @param {import('@playwright/test').ConsoleMessage} message
 */
export function recordMainLine(message) {
  const { level, error } = parseMainLine(message.type(), message.text())
  if (error) record(error)
  if (error?.operation === missingClaude.operation && error.message === missingClaude.message)
    missingClaudeLogged = true
  return level
}

/**
 * Die Aufzeichnung (support/trace.mjs) holt für ihr Bild des DOM jede `blob:`-Adresse der Seite mit `fetch`; die CSP
 * der App sperrt das (`connect-src` fällt auf `default-src 'self'` zurück), und Chromium meldet es auf der Konsole der
 * Seite. Ohne Aufzeichnung kommt die Meldung nicht (gemessen mit der Rückgabe in „Ticket prüfen“, testarchitektur/75). Die
 * App selbst holt keine `blob:`-Adresse.
 */
const traceFetchesBlob = /^Connecting to 'blob:app:\/\/minimap\/[^']+' violates the following Content Security Policy/

/**
 * Eine Konsolenzeile einer Seite; zählt nur als Fehler, wenn sie von der App selbst stammt.
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').ConsoleMessage} message
 */
export function recordRendererLine(page, message) {
  if (message.type() !== 'error') return
  if (traceEnabled && traceFetchesBlob.test(message.text())) return
  const url = message.location().url
  if (fromApp(url, page.url())) record(rendererError(message.text(), url))
}

/**
 * Ein nicht abgefangener Fehler einer Seite (`pageerror`).
 * @param {import('@playwright/test').Page} page
 * @param {Error} error
 */
export function recordPageError(page, error) {
  if (fromApp(undefined, page.url())) record(rendererError(`pageerror: ${error.message}`))
}

/**
 * @param {'main' | 'renderer'} source
 * @param {{ operation?: string | RegExp, message?: string | RegExp, reason?: string }} pattern
 * @param {boolean} optional
 */
function expectError(source, { operation, message, reason }, optional) {
  if (!state.inCase) throw new Error('Fehler erwartet ein Fall in seinem Rumpf oder in beforeEach, nicht außerhalb.')
  state.expectations.push({
    source,
    ...(operation !== undefined && { operation }),
    ...(message !== undefined && { message }),
    ...(optional && { optional, reason })
  })
}

/**
 * Der Fall löst diesen Fehler im Protokoll des Hauptprozesses absichtlich aus; tritt er nicht auf, scheitert der Fall.
 * `operation` und `message` als Teiltext oder regulärer Ausdruck.
 * @param {{ operation?: string | RegExp, message?: string | RegExp }} pattern
 */
export function expectMainError(pattern) {
  expectError('main', pattern, false)
}

/**
 * Wie `expectMainError` für einen Konsolenfehler oder `pageerror` der App-Seite (`pageerror: <Meldung>`).
 * Die Adresse einer Meldung steht in Klammern dahinter, etwa `Failed to load resource: … (app://minimap/x)`.
 * @param {{ message: string | RegExp }} pattern
 */
export function expectRendererError(pattern) {
  expectError('renderer', pattern, false)
}

/**
 * Dieser Fehler des Hauptprozesses darf auftreten, muss aber nicht: etwa nur auf einem System, nur unter Last, oder
 * als bekannter Befund mit Ticket. `reason` sagt, warum.
 * @param {{ operation?: string | RegExp, message?: string | RegExp, reason: string }} pattern
 */
export function allowMainError(pattern) {
  expectError('main', pattern, true)
}

/**
 * Nach dem Start der App (nach jedem Fall: `finishCaseErrors`): ob `claude` in der Ausgangslage fehlt. Stellt ein
 * `beforeAll` es wieder her, kann die Abfrage davor schon gescheitert sein; der nächste Fall darf diesen Fehler aus der
 * Pause haben, aber keinen eigenen.
 * @param {{ claudeMissing: boolean }} now
 */
export function noteClaudeBetweenCases({ claudeMissing }) {
  claudeWasMissing = claudeMissing
}

/** Nach jedem Start der App (`forwardLogs`), vor ihren Zeilen: Eine neue App meldet ein fehlendes `claude` wieder. */
export function noteAppLaunch() {
  missingClaudeLogged = false
}

/**
 * Ob der App eine Abfrage der Sessions gelang: Erst dann nennt die Übersicht der Startseite einen Status. Nordlicht
 * hat immer Sessions, auch beendete.
 * @param {import('@playwright/test').Page | undefined} page
 */
const sessionsKnown = (page) =>
  page?.evaluate(async () => Object.values(await window.minimap.sessions.overviews()).some(({ status }) => status))

/**
 * Vor einem Fall, vor dem ein `beforeAll` `claude` wiederherstellte: wartet, bis die erste Abfrage der App zu Ende ist.
 * Begann sie noch ohne `claude`, käme ihre Zeile sonst je nach Zeit erst im Fall an. Danach kommt keine mehr: Ist der
 * Fehler gemeldet, schweigt die App bis zur nächsten gelungenen Abfrage, und jede spätere findet `claude`.
 * @param {{ app: import('@playwright/test').ElectronApplication | undefined, current: import('@playwright/test').Page | undefined }} session
 * @param {boolean} claudeMissing ob die Ausgangslage „claude fehlt“ noch besteht
 * @param {(condition: () => unknown) => Promise<unknown>} until wartet auf eine Bedingung (`waitUntil`)
 */
export async function awaitFirstPoll({ app, current }, claudeMissing, until) {
  if (!claudeWasMissing || claudeMissing || missingClaudeLogged) return
  // Kein eigener Grund zu scheitern: Kommt die Zeile doch erst im Fall, meldet er sie.
  await until(async () => missingClaudeLogged || (await sessionsKnown(current))).catch((error) =>
    console.warn(`Erste Abfrage der Sessions nicht abgewartet: ${error?.message ?? error}`)
  )
  await drainLogs(app)
}

/**
 * Zu Beginn eines Falls: Ab jetzt zählen Fehler und Erwartungen zu ihm. `claudeMissing`: Die Ausgangslage
 * „claude fehlt“ (tests/e2e/fixtures/fixtures.mjs) besteht; die erste Abfrage der Sessions scheitert dann, je nach
 * Zeit in diesem oder einem anderen Fall. Fehlte `claude` nur in der Pause davor, ist nur ein Fehler aus ihr erlaubt.
 * @param {{ claudeMissing: boolean }} start
 */
export function beginCaseErrors({ claudeMissing }) {
  state.inCase = true
  state.expectations = []
  if (claudeMissing || claudeWasMissing)
    state.expectations.push({
      source: 'main',
      ...missingClaude,
      optional: true,
      reason: 'claude fehlt',
      beforeCase: !claudeMissing
    })
  claudeWasMissing = false
}

/**
 * Bis hierher Gemeldetes ist angekommen: Konsolenzeilen kommen über dieselbe Verbindung wie die Antwort auf einen
 * Aufruf, ein Hin und Zurück zu Hauptprozess und jeder Seite holt sie ein. Was hängt, hält den Fall nicht auf.
 * @param {import('@playwright/test').ElectronApplication | undefined} app
 */
export async function drainLogs(app) {
  if (!app) return
  const open = app.windows().filter((page) => !page.isClosed())
  const roundTrips = [app.evaluate(() => 0), ...open.map((page) => page.evaluate(() => 0))]
  await Promise.race([Promise.allSettled(roundTrips), new Promise((done) => setTimeout(done, 2_000))])
}

/**
 * Am Ende eines Falls: das Urteil als Meldung, leer, wenn alles stimmt. Danach sammeln sich die Fehler für den
 * nächsten Fall. Ein übersprungener Fall (`skipped`, etwa `test.fixme` zur Laufzeit) urteilt nicht: Fehler von vor
 * ihm zählen zum nächsten Fall, seine eigenen stehen in der Meldung, seine Erwartungen entfallen.
 * `claudeMissing` merkt sich die Ausgangslage für die Pause bis zum nächsten Fall (`noteClaudeBetweenCases`).
 * @param {{ skipped?: boolean, claudeMissing?: boolean }} [end]
 * @returns {string[]}
 */
export function finishCaseErrors({ skipped = false, claudeMissing = false } = {}) {
  noteClaudeBetweenCases({ claudeMissing })
  const { carried, own } = skipped ? carriedPastSkippedCase(state.errors) : { carried: [], own: state.errors }
  const lines = verdictMessage(judgeErrors(own, skipped ? [] : state.expectations))
  state.inCase = false
  state.errors = carried
  state.expectations = []
  return lines
}
