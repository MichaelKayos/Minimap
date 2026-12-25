// Prüft einen E2E-Lauf gegen die Fallliste, die Playwright vor dem Lauf für dieselbe Auswahl meldet
// (`playwright test --list --reporter=json` mit Stufe, Teil, Dateien und MINIMAP_E2E_GREP; testarchitektur/69):
// Jeder gelistete Fall ist bestanden. Ein Fall in `test.fixme` (Quarantäne mit Ticket,
// docs/e2e-teststrategie.md) zählt nicht als fehlend; ein Fall in `test.skip` lässt den Lauf scheitern.
// Fehler außerhalb der Fälle (`errors` im Bericht, etwa beim Abbau eines Workers) und Abweichungen vom Vertrag
// lassen den Lauf ebenfalls scheitern; beide macht kein Wiederholen einzelner Fälle grün.
import * as v from 'valibot'

/**
 * @typedef {{ id: string, file: string, title: string, path: string }} Case
 * Ein Fall: `id` ist die Kennung, die Playwright in Liste und Bericht gleich vergibt; `title` der eigene Titel
 * (`MINIMAP_E2E_GREP` wählt darüber), `path` Datei und Titelpfad für die Ausgabe.
 * @typedef {'list' | 'result'} ReportKind Die Fallliste vor dem Lauf oder der Bericht danach.
 * @typedef {{ listed: number, passed: number, missing: Case[], notRun: Case[], skipped: Case[], failed: Case[],
 *   quarantined: Case[], outside: string[], contract: string[], invalid: ReportKind[], interventions: string[] }} Verdict
 * `missing`: fehlt im Bericht; `notRun`: im Bericht, aber ohne Lauf und ohne Grund, etwa die übrigen Fälle einer Datei,
 * deren `beforeAll` scheiterte, oder nach einem Abbruch. `outside`: die erste Zeile jedes Fehlers außerhalb der Fälle;
 * `contract`: was der Hauptprozess schickte und nicht zum Vertrag passte (testing/29); `invalid`: welcher Bericht
 * nicht zum Schema passte; `interventions`: Eingriffe des Gerüsts, etwa ein wiederholter Start der App
 * (testarchitektur/96). Sie machen den Lauf nicht rot, die Ausgabe nennt sie.
 */

/**
 * @typedef {{ status: string, projectName: string, annotations: { type: string }[] }} ReportTest
 * @typedef {{ id: string, title: string, file?: string | undefined, tests: ReportTest[] }} ReportSpec
 * @typedef {{ title: string, file?: string | undefined, specs: ReportSpec[], suites: ReportSuite[] }} ReportSuite
 * @typedef {{ suites: ReportSuite[], errors: { message: string }[] }} Report
 * Was das Schema annimmt (fehlende Listen gelten als leer):
 * @typedef {{ status?: string | undefined, projectName?: string | undefined,
 *   annotations?: { type: string }[] | undefined }} ReportTestInput
 * @typedef {{ id: string, title: string, file?: string | undefined, tests?: ReportTestInput[] | undefined }} ReportSpecInput
 * @typedef {{ title?: string | undefined, file?: string | undefined, specs?: ReportSpecInput[] | undefined,
 *   suites?: ReportSuiteInput[] | undefined }} ReportSuiteInput
 */

const TestSchema = v.object({
  status: v.optional(v.string(), ''),
  projectName: v.optional(v.string(), ''),
  annotations: v.optional(v.array(v.object({ type: v.string() })), [])
})

const SpecSchema = v.object({
  id: v.string(),
  title: v.string(),
  file: v.optional(v.string()),
  tests: v.optional(v.array(TestSchema), [])
})

/** @type {v.GenericSchema<ReportSuiteInput, ReportSuite>} */
const SuiteSchema = v.object({
  title: v.optional(v.string(), ''),
  file: v.optional(v.string()),
  specs: v.optional(v.array(SpecSchema), []),
  suites: v.optional(v.array(v.lazy(() => SuiteSchema)), [])
})

/** Der JSON-Bericht von Playwright, soweit dieses Modul ihn liest; fehlende Listen gelten als leer. */
const ReportSchema = v.object({
  suites: v.optional(v.array(SuiteSchema), []),
  errors: v.optional(v.array(v.object({ message: v.optional(v.string(), '') })), [])
})

/**
 * Ein Bericht von Playwright aus gelesenem JSON, sonst `{ reason: 'invalid' }`.
 * @param {unknown} data
 * @returns {Report | { reason: 'invalid' }}
 */
function readReport(data) {
  const parsed = v.safeParse(ReportSchema, data)
  return parsed.success ? parsed.output : { reason: 'invalid' }
}

/**
 * Die Fälle eines Berichts von Playwright, je Kennung mit Status und Anmerkungen des Falls.
 * @param {Report} report
 * @returns {Map<string, { case: Case, status: string, annotations: string[] }>}
 */
function casesOf(report) {
  /** @type {Map<string, { case: Case, status: string, annotations: string[] }>} */
  const cases = new Map()
  /** @param {ReportSuite} suite @param {string[]} titles */
  const walk = (suite, titles) => {
    for (const spec of suite.specs)
      for (const test of spec.tests) cases.set(`${spec.id}|${test.projectName}`, entryOf(suite, spec, test, titles))
    for (const child of suite.suites) walk(child, [...titles, child.title])
  }
  // Die oberste Gruppe ist die Datei; ihr Titel steht schon als `file` vorn.
  for (const suite of report.suites) walk(suite, [])
  return cases
}

/**
 * Ein Fall des Berichts mit Status und Anmerkungen.
 * @param {ReportSuite} suite @param {ReportSpec} spec @param {ReportTest} test @param {string[]} titles
 * @returns {{ case: Case, status: string, annotations: string[] }}
 */
function entryOf(suite, spec, test, titles) {
  const file = spec.file ?? suite.file ?? ''
  const path = [file, ...titles, spec.title].join(' › ')
  const annotations = test.annotations.map(({ type }) => type)
  return { case: { id: spec.id, file, title: spec.title, path }, status: test.status, annotations }
}

/**
 * Die erste Zeile einer Meldung von Playwright, ohne Farben.
 * @param {string} message
 */
function firstLine(message) {
  // oxlint-disable-next-line no-control-regex -- Playwright färbt seine Meldungen mit ANSI-Folgen.
  return message.replace(/\u001b\[[0-9;]*m/g, '').split('\n', 1)[0] ?? ''
}

/** @type {Report} */
const EMPTY = { suites: [], errors: [] }

/**
 * Vergleicht die Liste vor dem Lauf mit dem Bericht danach. Ein Fall ohne Eintrag im Bericht fehlt, einer ohne Lauf
 * und ohne Grund lief nicht; einer mit `skip` ist übersprungen, einer mit `fixme` in Quarantäne. Dazu die Fehler
 * außerhalb der Fälle aus dem Bericht, die Abweichungen vom Vertrag (`contract`) und die Eingriffe des Gerüsts
 * (`interventions`), beide als Zeilen aus dem Protokoll.
 * @param {unknown} list Bericht von `--list --reporter=json`
 * @param {unknown} result `result.json` des Laufs
 * @param {{ contract?: readonly string[], interventions?: readonly string[] }} [extra]
 * @returns {Verdict}
 */
export function compareCases(list, result, { contract = [], interventions = [] } = {}) {
  const reports = { list: readReport(list), result: readReport(result) }
  /** @type {ReportKind[]} */
  const invalid = /** @type {const} */ (['list', 'result']).filter((kind) => 'reason' in reports[kind])
  const expectedReport = 'reason' in reports.list ? EMPTY : reports.list
  const actualReport = 'reason' in reports.result ? EMPTY : reports.result
  const ran = casesOf(actualReport)
  /** @type {Verdict} */
  const verdict = {
    listed: 0,
    passed: 0,
    missing: [],
    notRun: [],
    skipped: [],
    failed: [],
    quarantined: [],
    outside: actualReport.errors.map(({ message }) => firstLine(message)),
    contract: [...contract],
    invalid,
    interventions: [...interventions]
  }
  for (const [id, expected] of casesOf(expectedReport)) {
    verdict.listed++
    const actual = ran.get(id)
    const annotations = [...expected.annotations, ...(actual?.annotations ?? [])]
    if (actual?.status === 'expected') verdict.passed++
    else if (annotations.includes('fixme')) verdict.quarantined.push(expected.case)
    else if (actual?.status === 'unexpected' || actual?.status === 'flaky') verdict.failed.push(expected.case)
    else if (!actual) verdict.missing.push(expected.case)
    else if (annotations.includes('skip')) verdict.skipped.push(expected.case)
    else verdict.notRun.push(expected.case)
  }
  return verdict
}

/**
 * Was außer gescheiterten Fällen den Lauf rot macht und durch Wiederholen nicht grün wird: unlesbare Berichte,
 * Fehler außerhalb der Fälle, Abweichungen vom Vertrag.
 * @param {Verdict} verdict
 */
function beyondCases({ outside, contract, invalid }) {
  return outside.length > 0 || contract.length > 0 || invalid.length > 0
}

/**
 * Ob der Lauf besteht: mindestens ein gelisteter Fall, keiner fehlt, lief nicht, ist übersprungen oder gescheitert,
 * und nichts außerhalb der Fälle.
 * @param {Verdict} verdict
 */
export function verdictPasses(verdict) {
  const { listed, missing, notRun, skipped, failed } = verdict
  return listed > 0 && !missing.length && !notRun.length && !skipped.length && !failed.length && !beyondCases(verdict)
}

/** @type {Record<ReportKind, string>} */
const invalidLine = {
  list: 'Fallliste von Playwright unlesbar (passt nicht zum Schema).',
  result: 'Bericht von Playwright unlesbar (passt nicht zum Schema).'
}

/**
 * Je Eingriff des Gerüsts eine Zeile.
 * @param {Verdict} verdict
 */
export const interventionLines = ({ interventions }) => interventions.map((line) => `  Eingriff des Gerüsts: ${line}`)

/**
 * Die Ausgabe zum Urteil: eine Zeile mit den Zahlen, dann je Fall, was mit ihm war, und was außerhalb der Fälle war.
 * @param {Verdict} verdict
 * @returns {string[]}
 */
export function verdictLines(verdict) {
  const beyond = [
    ...verdict.invalid.map((kind) => `  ${invalidLine[kind]}`),
    ...verdict.outside.map((message) => `  Außerhalb der Fälle: ${message}`),
    ...verdict.contract.map((line) => `  Vertrag: ${line}`),
    ...interventionLines(verdict)
  ]
  if (!verdict.listed) return ['Playwright listet für diese Auswahl keinen Fall: Filter oder Specs prüfen.', ...beyond]
  return [
    `${verdict.listed} Fälle gelistet, ${verdict.passed} bestanden, ${verdict.missing.length} fehlen, ${verdict.notRun.length} nicht gelaufen, ` +
      `${verdict.skipped.length} übersprungen, ${verdict.failed.length} gescheitert, ${verdict.quarantined.length} in Quarantäne.`,
    ...verdict.missing.map(({ path }) => `  Fehlt: ${path}`),
    ...verdict.notRun.map(({ path }) => `  Nicht gelaufen: ${path}`),
    ...verdict.skipped.map(({ path }) => `  Übersprungen: ${path}`),
    ...verdict.failed.map(({ path }) => `  Gescheitert: ${path}`),
    ...verdict.quarantined.map(({ path }) => `  In Quarantäne (test.fixme): ${path}`),
    ...beyond
  ]
}

/**
 * Die Fälle, die `parallel.mjs` einzeln wiederholen darf: die gescheiterten und die, die ihretwegen nicht liefen (die
 * übrigen einer Datei nach gescheitertem `beforeAll`). Fehlt daneben ein Fall im Bericht, ist einer übersprungen,
 * steht ein Fehler außerhalb der Fälle oder eine Abweichung vom Vertrag im Urteil oder war ein Bericht unlesbar, macht
 * kein Wiederholen den Lauf grün; dann `undefined`, ebenso ohne Urteil oder ohne gescheiterten Fall. Ein Urteil aus
 * einer älteren Fassung ohne die Felder außerhalb der Fälle gilt nicht.
 * @param {Verdict | undefined} verdict
 * @returns {Case[] | undefined}
 */
export function repeatableFailures(verdict) {
  if (!verdict?.listed || verdict.missing.length || verdict.skipped.length || !verdict.failed.length) return undefined
  if (!verdict.outside || !verdict.contract || !verdict.invalid || beyondCases(verdict)) return undefined
  return [...verdict.failed, ...verdict.notRun]
}
