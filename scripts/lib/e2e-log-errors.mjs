// Fehler im Protokoll eines E2E-Falls (testarchitektur/75): Das Gerüst (tests/e2e/support/logged-errors.mjs) sammelt je
// Fall die Fehler des Hauptprozesses (Zeilen des Loggers mit `level: "error"`) und der Oberfläche (Konsolenfehler
// und `pageerror` der App-Seiten). Hier steht die reine Logik: Zeilen lesen und gegen die Erwartungen des Falls
// abgleichen. Ein Fehler, den keine Erwartung deckt, lässt den Fall scheitern; eine verlangte Erwartung ohne Fehler
// auch, damit Erwartungen nicht veralten.

/**
 * @typedef {'main' | 'renderer'} ErrorSource
 * @typedef {{ source: ErrorSource, operation?: string, message: string, url?: string, beforeCase?: boolean }} LoggedError
 * Ein gesammelter Fehler. `operation`: die Operation des Loggers (nur Hauptprozess); `url`: woher eine Meldung der
 * Oberfläche stammt; `beforeCase`: kam zwischen zwei Fällen an (Start der App, `beforeAll`) und zählt zum nächsten.
 * @typedef {string | RegExp} TextPattern Teiltext oder regulärer Ausdruck.
 * @typedef {{ source: ErrorSource, operation?: TextPattern, message?: TextPattern, optional?: boolean, reason?: string, beforeCase?: boolean }} ErrorExpectation
 * Eine Erwartung des Falls. Ohne `optional` muss mindestens ein Fehler auf sie passen; mit `optional` darf einer
 * auftreten (etwa ein Fehler, der nur manchmal oder nur auf einem System kommt), `reason` sagt, warum. Mit
 * `beforeCase` deckt sie nur Fehler, die vor dem Fall ankamen.
 * @typedef {{ unexpected: LoggedError[], missing: ErrorExpectation[] }} ErrorVerdict
 */

/** Die Stufe einer Konsolenzeile: `error`, `warning` oder `log`. */
const levels = /** @type {const} */ ({ error: 'error', warn: 'warning' })

/**
 * Liest eine Konsolenzeile des Hauptprozesses. Der Logger schreibt jede Zeile als JSON mit `level` über
 * `console.log` (architecture/120); sonst gilt die Art des Aufrufs. Ein Fehler ist nur eine Zeile des Loggers mit
 * `level: "error"`: Was Electron oder eine Bibliothek selbst auf die Konsole schreibt, steht nur in der Ausgabe.
 * @param {string} type Art des Aufrufs (`log`, `warning`, `error` …)
 * @param {string} text
 * @returns {{ level: string, error?: LoggedError }}
 */
export function parseMainLine(type, text) {
  if (type !== 'log') return { level: type }
  /** @type {unknown} */
  let line
  try {
    line = JSON.parse(text)
  } catch {
    return { level: 'log' }
  }
  if (typeof line !== 'object' || line === null) return { level: 'log' }
  const { level, operation, message } = /** @type {Record<string, unknown>} */ (line)
  const known = typeof level === 'string' && level in levels ? levels[/** @type {'error' | 'warn'} */ (level)] : 'log'
  if (known !== 'error') return { level: known }
  /** @type {LoggedError} */
  const error = { source: 'main', message: typeof message === 'string' ? message : '' }
  if (typeof operation === 'string') error.operation = operation
  return { level: known, error }
}

/**
 * Ob eine Meldung der Oberfläche von der App selbst stammt (`app://`) und nicht von fremdem Inhalt, den sie zeigt:
 * HTML-Vorschau (`minimap-preview:`), Gäste des Studios (`minimap-studio:`), Seiten im Netz. Fehler fremder Seiten
 * gehören nicht der App. Ohne Adresse zählt die Seite, in der die Meldung erschien.
 * @param {string | undefined} url Adresse der Meldung
 * @param {string} pageUrl Adresse der Seite
 */
export function fromApp(url, pageUrl) {
  return (url || pageUrl).startsWith('app://')
}

/**
 * Ein Fehler der Oberfläche: nur die erste Zeile, ohne Stapel. `url` nur, wenn die Meldung sie nicht schon nennt.
 * @param {string} text
 * @param {string} [url]
 * @returns {LoggedError}
 */
export function rendererError(text, url) {
  const message = text.split('\n', 1)[0] ?? ''
  return url && !message.includes(url) ? { source: 'renderer', message, url } : { source: 'renderer', message }
}

/** @param {TextPattern | undefined} pattern @param {string | undefined} text */
function fits(pattern, text) {
  if (pattern === undefined) return true
  if (text === undefined) return false
  return typeof pattern === 'string' ? text.includes(pattern) : pattern.test(text)
}

/** @param {ErrorExpectation} expectation @param {LoggedError} error */
function covers(expectation, error) {
  if (expectation.source !== error.source || (expectation.beforeCase && !error.beforeCase)) return false
  const text = error.url ? `${error.message} (${error.url})` : error.message
  return fits(expectation.operation, error.operation) && fits(expectation.message, text)
}

/**
 * Gleicht die Fehler eines Falls mit seinen Erwartungen ab. Eine Erwartung deckt beliebig viele Fehler.
 * @param {LoggedError[]} errors
 * @param {ErrorExpectation[]} expectations
 * @returns {ErrorVerdict}
 */
export function judgeErrors(errors, expectations) {
  const met = new Set()
  /** @type {LoggedError[]} */
  const unexpected = []
  for (const error of errors) {
    const matching = expectations.filter((expectation) => covers(expectation, error))
    if (matching.length === 0) unexpected.push(error)
    for (const expectation of matching) met.add(expectation)
  }
  const missing = expectations.filter((expectation) => !expectation.optional && !met.has(expectation))
  return { unexpected, missing }
}

/** @param {TextPattern | undefined} pattern */
const shown = (pattern) => (pattern === undefined ? '' : typeof pattern === 'string' ? `„${pattern}“` : String(pattern))

/** @param {LoggedError} error */
function errorLine(error) {
  const where = error.operation ? `${error.operation}: ` : ''
  const from = error.url ? ` (${error.url})` : ''
  return `[${error.source}] ${where}${error.message}${from}${error.beforeCase ? ' – vor dem Fall' : ''}`
}

/**
 * Die Meldung zum Urteil, leer, wenn alles stimmt. Gleiche Fehler stehen einmal mit ihrer Zahl.
 * @param {ErrorVerdict} verdict
 * @returns {string[]}
 */
export function verdictMessage({ unexpected, missing }) {
  /** @type {Map<string, number>} */
  const counted = new Map()
  for (const error of unexpected) {
    const line = errorLine(error)
    counted.set(line, (counted.get(line) ?? 0) + 1)
  }
  const lines = []
  if (counted.size) {
    lines.push(
      'Unerwartete Fehler im Protokoll (testarchitektur/75). Behebe sie, oder erwarte einen gewollten Fehler mit ' +
        'expectMainError/expectRendererError aus tests/e2e/support/logged-errors.mjs:'
    )
    for (const [line, count] of counted) lines.push(`  ${line}${count > 1 ? ` (${count}×)` : ''}`)
  }
  if (missing.length) {
    lines.push('Erwartet, aber nicht aufgetreten:')
    for (const { source, operation, message } of missing)
      lines.push(`  [${source}] ${[shown(operation), shown(message)].filter(Boolean).join(' ')}`)
  }
  return lines
}

/**
 * Was am Ende eines Falls mit seinen Fehlern geschieht: `fail` lässt einen sonst grünen Fall scheitern, `warn` meldet
 * nur. Nur gemeldet wird, wenn der Fall schon scheiterte, `MINIMAP_E2E_ERRORS=warn` gilt oder der Fall übersprungen
 * ist (`test.fixme` oder `test.skip` zur Laufzeit): Ein Fehler im Abbau machte aus der Quarantäne sonst einen
 * gescheiterten Fall, den das Urteil weiter als Quarantäne zählt, und der Lauf endete rot mit „0 gescheitert“.
 * @param {{ hasErrors: boolean, failedBefore: boolean, skipped: boolean, onlyWarn: boolean }} state
 * @returns {'none' | 'warn' | 'fail'}
 */
export function caseErrorOutcome({ hasErrors, failedBefore, skipped, onlyWarn }) {
  if (!hasErrors) return 'none'
  return failedBefore || skipped || onlyWarn ? 'warn' : 'fail'
}

/**
 * Die Fehler eines übersprungenen Falls: Was vor ihm ankam (`beforeCase`), zählt wie sonst zum nächsten Fall, der
 * läuft; was in ihm selbst ankam, wird nur gemeldet.
 * @param {LoggedError[]} errors
 * @returns {{ carried: LoggedError[], own: LoggedError[] }}
 */
export function carriedPastSkippedCase(errors) {
  return { carried: errors.filter((error) => error.beforeCase), own: errors.filter((error) => !error.beforeCase) }
}
