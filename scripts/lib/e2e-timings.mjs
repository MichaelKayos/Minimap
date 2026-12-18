// Auswertung eines JSON-Berichts von Playwright (`reporter: json`): Zeit je Datei und je Fall.

/**
 * Alle Fälle eines Berichts mit Datei, Titel und Dauer aller Versuche.
 * @param {any} report
 * @returns {{ file: string, title: string, ms: number }[]}
 */
export function testsOf(report) {
  /** @type {{ file: string, title: string, ms: number }[]} */
  const found = []
  /** @param {any} suite @param {string[]} path */
  const walk = (suite, path) => {
    const titles = suite.title && suite.title !== suite.file ? [...path, suite.title] : path
    for (const spec of suite.specs ?? []) {
      const ms = (spec.tests ?? [])
        .flatMap((/** @type {any} */ test) => test.results ?? [])
        .reduce((/** @type {number} */ sum, /** @type {any} */ result) => sum + (result.duration ?? 0), 0)
      found.push({ file: spec.file ?? suite.file, title: [...titles, spec.title].join(' › '), ms })
    }
    for (const child of suite.suites ?? []) walk(child, titles)
  }
  for (const suite of report.suites ?? []) walk(suite, [])
  return found
}

/**
 * Zeit und Zahl der Fälle je Datei, die langsamste zuerst.
 * @param {any} report
 */
export function fileTimings(report) {
  /** @type {Map<string, { file: string, ms: number, tests: number }>} */
  const files = new Map()
  for (const { file, ms } of testsOf(report)) {
    const entry = files.get(file) ?? { file, ms: 0, tests: 0 }
    entry.ms += ms
    entry.tests += 1
    files.set(file, entry)
  }
  return [...files.values()].sort((a, b) => b.ms - a.ms)
}

/**
 * Die `count` langsamsten Fälle.
 * @param {any} report
 * @param {number} count
 */
export function slowestTests(report, count) {
  return testsOf(report)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, count)
}

/**
 * Die Zeiten der ersten Stufe für tests/e2e/timings.json: Pfad der Spec-Datei relativ zu
 * tests/e2e/ (`jobs/…`, `eigenschaften/…`) → Sekunden. Neue Messungen ersetzen ältere derselben Datei; Dateien, die es
 * nicht mehr gibt (`present`), fallen heraus. So frischt auch ein Teillauf (`--files`) nur
 * seine Dateien auf. Die Schlüssel stehen sortiert, damit der Diff klein bleibt.
 * @param {readonly unknown[]} reports Berichte `fake*-result.json` eines Laufs
 * @param {Readonly<Record<string, number>>} known bisherige Zeiten
 * @param {readonly string[]} present die Spec-Dateien der ersten Stufe (`stageSpecs` in e2e-plan.mjs)
 * @returns {Record<string, number>}
 */
export function specTimings(reports, known, present) {
  /** @type {Record<string, number>} */
  const merged = { ...known }
  for (const report of reports)
    for (const { file, ms } of fileTimings(report)) {
      merged[file.replace(/\\/g, '/')] = Math.round(ms / 100) / 10
    }
  const names = new Set(present)
  return Object.fromEntries(
    Object.entries(merged)
      .filter(([name]) => names.has(name))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  )
}

/**
 * Liest tests/e2e/timings.json: nur Einträge mit einer Zahl ab null zählen, alles andere fällt weg.
 * @param {unknown} json
 * @returns {Record<string, number>}
 */
export function parseTimings(json) {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return {}
  return Object.fromEntries(
    Object.entries(json).filter(
      ([, seconds]) => typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0
    )
  )
}

/**
 * Sekunden je Datei in der gegebenen Reihenfolge. Eine Datei ohne Messung zählt mit dem
 * Median der gemessenen. Ohne eine einzige Messung `undefined`: Dann gibt es nichts abzuwägen.
 * @param {readonly string[]} files
 * @param {Readonly<Record<string, number>>} timings
 * @returns {number[] | undefined}
 */
export function secondsFor(files, timings) {
  const measured = Object.values(timings).sort((a, b) => a - b)
  if (!measured.length) return undefined
  const middle = Math.floor(measured.length / 2)
  const median =
    measured.length % 2 ? (measured[middle] ?? 0) : ((measured[middle - 1] ?? 0) + (measured[middle] ?? 0)) / 2
  return files.map((file) => timings[file] ?? median)
}
