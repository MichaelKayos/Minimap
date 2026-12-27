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
 * tests/e2e/ (`jobs/…`, `eigenschaften/…`) → Sekunden. Je Datei gilt der Median aus der bisherigen Zeit und allen
 * neuen Messungen (testarchitektur/70): Bei einem Lauf ist das die Mitte zwischen alt und neu, ein Ausreißer zählt also nur
 * halb; ab zwei Läufen überstimmen sie eine alte Zeit, auch eine von einem anderen Rechner. Dateien ohne neue Messung
 * behalten ihre Zeit, Dateien, die es nicht mehr gibt (`present`), fallen heraus. So frischt auch ein Teillauf
 * (`--files`) nur seine Dateien auf. Die Schlüssel stehen sortiert, damit der Diff klein bleibt.
 * @param {readonly unknown[]} reports Berichte `fake*-result.json` eines oder mehrerer Läufe
 * @param {Readonly<Record<string, number>>} known bisherige Zeiten
 * @param {readonly string[]} present die Spec-Dateien der ersten Stufe (`stageSpecs` in e2e-plan.mjs)
 * @returns {Record<string, number>}
 */
export function specTimings(reports, known, present) {
  /** @type {Map<string, number[]>} */
  const measured = new Map()
  for (const report of reports)
    for (const { file, ms } of fileTimings(report)) {
      const name = file.replace(/\\/g, '/')
      measured.set(name, [...(measured.get(name) ?? []), ms / 1000])
    }
  const names = new Set(present)
  return Object.fromEntries(
    [...new Set([...Object.keys(known), ...measured.keys()])]
      .filter((name) => names.has(name))
      .sort()
      .map((name) => {
        const old = known[name]
        const values = [...(old === undefined ? [] : [old]), ...(measured.get(name) ?? [])]
        return [name, Math.round(median(values) * 10) / 10]
      })
  )
}

/**
 * Der Median; bei gerader Zahl die Mitte der beiden mittleren, ohne Werte 0.
 * @param {readonly number[]} values
 */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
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
  const measured = Object.values(timings)
  if (!measured.length) return undefined
  const estimate = median(measured)
  return files.map((file) => timings[file] ?? estimate)
}
