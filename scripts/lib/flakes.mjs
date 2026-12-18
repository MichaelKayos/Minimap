// Flake-Liste aus wiederholten Läufen (testing/62): je Fall, wie oft er lief, wie oft er scheiterte und mit
// welcher ersten Meldung. Liest die JSON-Berichte von Playwright (`reporter: json`), wie sie die E2E-Stufe `fake`
// (tests/e2e/run.mjs) und `test:web` schreiben.

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')
const MAX_ERROR = 200

/**
 * Die erste Zeile einer Fehlermeldung, ohne Farbcodes und gekürzt.
 * @param {unknown} message
 * @returns {string}
 */
export function firstLine(message) {
  if (typeof message !== 'string') return ''
  const line =
    message
      .replace(ANSI, '')
      .split('\n')
      .map((part) => part.trim())
      .find(Boolean) ?? ''
  return line.length > MAX_ERROR ? `${line.slice(0, MAX_ERROR - 1)}…` : line
}

/** @param {unknown} value @returns {value is Record<string, any>} */
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
/** @param {unknown} path */
const slashes = (path) => String(path ?? '').replace(/\\/g, '/')
/** @param {unknown} value @returns {any[]} */
const listOf = (value) => (Array.isArray(value) ? value : [])

/** @param {any} test */
function errorOf(test) {
  for (const result of listOf(test.results)) {
    const message = firstLine(result?.error?.message ?? result?.errors?.[0]?.message)
    if (message) return message
  }
  return ''
}

/**
 * @param {any} spec
 * @param {any} suite
 * @param {string[]} titles
 * @returns {{ key: string, failed: boolean, error: string }[]}
 */
function specOutcomes(spec, suite, titles) {
  const file = slashes(spec?.file ?? suite.file)
  const title = [...titles, spec?.title].join(' › ')
  return listOf(spec?.tests)
    .filter((test) => test?.status !== 'skipped')
    .map((test) => {
      const failed = test?.status === 'unexpected' || test?.status === 'flaky'
      const project = test?.projectName ? `${test.projectName} › ` : ''
      return { key: `${project}${file} › ${title}`, failed, error: failed ? errorOf(test) : '' }
    })
}

/**
 * Die gelaufenen Fälle eines Berichts mit Ergebnis. Übersprungene Fälle zählen nicht als Lauf.
 * @param {unknown} report
 * @returns {{ key: string, failed: boolean, error: string }[]}
 */
export function outcomesOf(report) {
  if (!isObject(report)) return []
  /** @param {any} suite @param {string[]} path @returns {{ key: string, failed: boolean, error: string }[]} */
  const walk = (suite, path) => {
    if (!isObject(suite)) return []
    // Die Gruppe einer Datei trägt den Pfad als Titel, unter Windows mit `\\`, im Feld `file` mit `/`.
    const titles = suite.title && slashes(suite.title) !== slashes(suite.file) ? [...path, suite.title] : path
    return [
      ...listOf(suite.specs).flatMap((spec) => specOutcomes(spec, suite, titles)),
      ...listOf(suite.suites).flatMap((child) => walk(child, titles))
    ]
  }
  return listOf(report.suites).flatMap((suite) => walk(suite, []))
}

/**
 * @typedef {{ group: string, run: number, report: unknown }} RunReport
 * @typedef {{ group: string, key: string, runs: number, failures: number, firstError: string }} FlakeEntry
 * @typedef {{ group: string, run: number }} BrokenRun
 */

/**
 * Wertet die Durchgänge aus. `expected` nennt je Gruppe die Zahl der Durchgänge. Ein fehlender Bericht oder einer
 * ohne Fälle steht unter `broken`: Er zählt als gescheiterter Durchgang, nicht als „keine Flakes“. Die Liste nennt
 * alle Fälle, die gescheiterten zuerst.
 * @param {readonly RunReport[]} reports
 * @param {Readonly<Record<string, number>>} expected
 * @returns {{ tests: FlakeEntry[], broken: BrokenRun[] }}
 */
export function flakeList(reports, expected) {
  /** @type {Map<string, FlakeEntry>} */
  const tests = new Map()
  /** @type {BrokenRun[]} */
  const broken = []
  for (const { group, run } of planned(expected)) {
    const outcomes = outcomesOf(reports.find((entry) => entry.group === group && entry.run === run)?.report)
    if (!outcomes.length) broken.push({ group, run })
    for (const outcome of outcomes) count(tests, group, outcome)
  }
  const sorted = [...tests.values()].sort(
    (a, b) => b.failures - a.failures || a.group.localeCompare(b.group) || a.key.localeCompare(b.key)
  )
  return { tests: sorted, broken }
}

/**
 * Jeder erwartete Durchgang je Gruppe, gezählt ab 1.
 * @param {Readonly<Record<string, number>>} expected
 */
function planned(expected) {
  return Object.entries(expected).flatMap(([group, runs]) =>
    Array.from({ length: runs }, (_, index) => ({ group, run: index + 1 }))
  )
}

/**
 * Zählt einen Lauf eines Falls; die erste Meldung bleibt.
 * @param {Map<string, FlakeEntry>} tests
 * @param {string} group
 * @param {{ key: string, failed: boolean, error: string }} outcome
 */
function count(tests, group, { key, failed, error }) {
  const id = `${group}\n${key}`
  const entry = tests.get(id) ?? { group, key, runs: 0, failures: 0, firstError: '' }
  entry.runs++
  if (failed) {
    entry.failures++
    entry.firstError ||= error
  }
  tests.set(id, entry)
}

/** @param {string} text */
const cell = (text) => text.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|')

/**
 * Die Zusammenfassung für `$GITHUB_STEP_SUMMARY`: nur Fälle mit Fehlern, dazu Durchgänge ohne Bericht.
 * @param {string} system
 * @param {{ tests: readonly FlakeEntry[], broken: readonly BrokenRun[] }} list
 * @returns {string}
 */
export function flakeMarkdown(system, list) {
  const failing = list.tests.filter((test) => test.failures > 0)
  const lines = [`## Flake-Liste ${system}`, '']
  if (!failing.length) lines.push(`Kein Fall scheiterte (${list.tests.length} Fälle).`)
  else {
    const verb = failing.length === 1 ? 'scheiterte' : 'scheiterten'
    lines.push(`${failing.length} von ${list.tests.length} Fällen ${verb} mindestens einmal.`, '')
    lines.push('| Gruppe | Fall | Fehler | Läufe | Erste Meldung |', '| --- | --- | --- | --- | --- |')
    for (const test of failing)
      lines.push(
        `| ${test.group} | ${cell(test.key)} | ${test.failures} | ${test.runs} | ${cell(test.firstError) || '–'} |`
      )
  }
  if (list.broken.length) {
    lines.push('', 'Durchgänge ohne Bericht oder ohne Fälle (Abbruch, Build, Start der App):')
    for (const { group, run } of list.broken) lines.push(`- ${group}, Durchgang ${run}`)
  }
  return `${lines.join('\n')}\n`
}

/**
 * Liest die Zahl der Durchgänge als ganze Zahl ab 1, sonst `undefined`.
 * @param {string | undefined} value
 * @returns {number | undefined}
 */
export function runCount(value) {
  if (value === undefined || !/^[1-9]\d{0,3}$/.test(value)) return undefined
  return Number(value)
}

/**
 * Der Dateiname eines Berichts: `<gruppe>-<durchgang>.json`, etwa `fake-3.json`.
 * @param {string} name
 * @returns {{ group: string, run: number } | undefined}
 */
export function reportFile(name) {
  const match = /^([a-z]+)-([1-9]\d*)\.json$/.exec(name)
  return match ? { group: String(match[1]), run: Number(match[2]) } : undefined
}
