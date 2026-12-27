// Flake-Liste aus wiederholten Läufen (testing/62): je Fall, wie oft er lief, wie oft er scheiterte und mit
// welcher ersten Meldung. Liest die JSON-Berichte von Playwright (`reporter: json`), wie sie die E2E-Stufe `fake`
// (tests/e2e/run.mjs) und `test:web` schreiben.
import * as v from 'valibot'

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

/** @param {unknown} path */
const slashes = (path) => String(path ?? '').replace(/\\/g, '/')
/** @param {unknown} value @returns {any[]} */
const listOf = (value) => (Array.isArray(value) ? value : [])
const AnyList = v.fallback(v.array(v.unknown()), [])
const Name = v.fallback(v.string(), '')
const SuiteSchema = v.object({ title: Name, file: Name, specs: AnyList, suites: AnyList })
const SpecNames = v.object({ file: v.fallback(v.optional(v.string()), undefined), title: Name })

/** @param {any} test */
function errorOf(test) {
  for (const result of listOf(test.results)) {
    const message = firstLine(result?.error?.message ?? result?.errors?.[0]?.message)
    if (message) return message
  }
  return ''
}

/**
 * @typedef {{ key: string, file: string, title: string, project: string, failed: boolean, error: string }} Outcome
 * `file` mit `/`, `title` der Titelpfad unter der Datei, `project` das Projekt von Playwright (leer ohne Projekt).
 */

/**
 * Die Specs eines Berichts mit Datei (`/` als Trenner) und vollem Titel (Describe-Blöcke und Fall, mit ` › `).
 * Auch für `scripts/lib/ci-failures.mjs`.
 * @param {unknown} report
 * @returns {{ file: string, title: string, spec: any }[]}
 */
export function specsOf(report) {
  /** @param {unknown} value @param {string[]} path @returns {{ file: string, title: string, spec: any }[]} */
  const walk = (value, path) => {
    const read = v.safeParse(SuiteSchema, value)
    if (!read.success) return []
    const suite = read.output
    // Die Gruppe einer Datei trägt den Pfad als Titel, unter Windows mit `\\`, im Feld `file` mit `/`.
    const titles = suite.title && slashes(suite.title) !== slashes(suite.file) ? [...path, suite.title] : path
    return [
      ...suite.specs.map((spec) => {
        const named = v.safeParse(SpecNames, spec)
        const { file, title } = named.success ? named.output : { file: undefined, title: '' }
        return { file: slashes(file ?? suite.file), title: [...titles, title].join(' › '), spec }
      }),
      ...suite.suites.flatMap((child) => walk(child, titles))
    ]
  }
  const read = v.safeParse(v.object({ suites: AnyList }), report)
  return read.success ? read.output.suites.flatMap((suite) => walk(suite, [])) : []
}

/**
 * Die gelaufenen Fälle eines Berichts mit Ergebnis. Übersprungene Fälle zählen nicht als Lauf.
 * @param {unknown} report
 * @returns {Outcome[]}
 */
export function outcomesOf(report) {
  return specsOf(report).flatMap(({ file, title, spec }) =>
    listOf(spec?.tests)
      .filter((test) => test?.status !== 'skipped')
      .map((test) => {
        const failed = test?.status === 'unexpected' || test?.status === 'flaky'
        const project = test?.projectName ? String(test.projectName) : ''
        const key = `${project ? `${project} › ` : ''}${file} › ${title}`
        return { key, file, title, project, failed, error: failed ? errorOf(test) : '' }
      })
  )
}

/**
 * @typedef {{ group: string, run: number, report: unknown }} RunReport
 * @typedef {{ group: string, key: string, file: string, title: string, project: string, runs: number, failures: number, firstError: string }} FlakeEntry
 * @typedef {{ group: string, run: number }} BrokenRun
 */

/**
 * Ob ein Fall in jedem seiner Durchgänge scheiterte: ein dauerhafter Fehler, kein Wackeln. Mit nur einem Durchgang
 * lässt sich beides nicht trennen; ein roter Durchgang zählt dann als „scheitert immer“.
 * @param {Pick<FlakeEntry, 'runs' | 'failures'>} entry
 */
export const alwaysFails = (entry) => entry.runs > 0 && entry.failures === entry.runs

/**
 * Teilt die gescheiterten Fälle: `failing` scheiterte in jedem Durchgang (ein Fehler), `flaky` nur in manchen.
 * @param {readonly FlakeEntry[]} tests
 * @returns {{ failing: FlakeEntry[], flaky: FlakeEntry[] }}
 */
export function splitFailures(tests) {
  const failed = tests.filter((test) => test.failures > 0)
  return { failing: failed.filter(alwaysFails), flaky: failed.filter((test) => !alwaysFails(test)) }
}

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
 * @param {Outcome} outcome
 */
function count(tests, group, { key, file, title, project, failed, error }) {
  const id = `${group}\n${key}`
  const entry = tests.get(id) ?? { group, key, file, title, project, runs: 0, failures: 0, firstError: '' }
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
 * Eine Tabelle der Fälle mit Fehlern.
 * @param {readonly Pick<FlakeEntry, 'group' | 'key' | 'runs' | 'failures' | 'firstError'>[]} tests
 */
const table = (tests) => [
  '| Gruppe | Fall | Fehler | Läufe | Erste Meldung |',
  '| --- | --- | --- | --- | --- |',
  ...tests.map(
    (test) =>
      `| ${test.group} | ${cell(test.key)} | ${test.failures} | ${test.runs} | ${cell(test.firstError) || '–'} |`
  )
]

/**
 * Die Zusammenfassung für `$GITHUB_STEP_SUMMARY`: nur Fälle mit Fehlern, getrennt nach „Scheitert immer“ (jeder
 * Durchgang rot, ein Fehler) und „Wackelt“, dazu Durchgänge ohne Bericht.
 * @param {string} system
 * @param {{ tests: readonly FlakeEntry[], broken: readonly BrokenRun[] }} list
 * @returns {string}
 */
export function flakeMarkdown(system, list) {
  const { failing, flaky } = splitFailures(list.tests)
  const lines = [`## Flake-Liste ${system}`, '']
  const failed = failing.length + flaky.length
  if (!failed) lines.push(`Kein Fall scheiterte (${list.tests.length} Fälle).`)
  else {
    const verb = failed === 1 ? 'scheiterte' : 'scheiterten'
    lines.push(`${failed} von ${list.tests.length} Fällen ${verb} mindestens einmal.`)
  }
  if (failing.length)
    lines.push('', '### Scheitert immer', '', 'In jedem Durchgang rot: ein Fehler, kein Flake.', '', ...table(failing))
  if (flaky.length) lines.push('', '### Wackelt', '', ...table(flaky))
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
