// Die Wiederholung mit Trace (testarchitektur/73): Mit `MINIMAP_E2E_TRACE=wiederholung` (Vorgabe in der CI,
// .github/workflows/electron-e2e-plattform.yml) fährt tests/e2e/run.mjs den ersten Durchgang einer Stufe ohne Trace
// (er kostete in der Fake-Stufe 12 % Fallzeit); scheitern Fälle, läuft jeder danach einzeln noch einmal mit Trace,
// nur zur Diagnose. `retries` bleibt 0: Die Wiederholung macht den Lauf nie grün. Ein Fall, der einzeln besteht,
// heißt „wackelt“; sein Trace verfällt wie der jedes grünen Falls (tests/e2e/support/trace.mjs).
// Welche Fälle, wie viele, wie das Ergebnis lautet und wie es in der Zusammenfassung
// `<stufe>[-<teil>]-wiederholung.json` steht (gelesen von `npm run ci:fehler`).
import * as v from 'valibot'

/** @typedef {import('./e2e-expected.mjs').Case} Case @typedef {import('./e2e-expected.mjs').Verdict} Verdict */
/**
 * @typedef {{ cases: Case[] } | { reason: 'none' | 'beyond-cases' } | { reason: 'too-many', count: number }} RepeatPlan
 * @typedef {'red' | 'flaky' | 'not-run' | 'skipped'} RepeatOutcome `skipped`: nicht wiederholt, die Zeit war um.
 * @typedef {{ path: string, outcome: RepeatOutcome, output: string }} RepeatedCase `output`: der Ordner von Playwright
 *   für diese Wiederholung, relativ zu den Protokollen (`trace.zip`, `error-context.md`); leer ohne Wiederholung.
 */

/** Der Wert von MINIMAP_E2E_TRACE für erster Durchgang ohne, Wiederholung mit Trace. */
export const REPEAT_SETTING = 'wiederholung'

/**
 * Mehr gescheiterte Fälle wiederholt run.mjs nicht: Dann ist es kein Einzelfall, sondern etwas Grundsätzliches, und
 * die Traces von zehn Fällen reichen zur Diagnose. Ein Fall einzeln kostet etwa 15 s (Playwright, Fallliste, Start
 * der App) plus seine Zeit; zehn passen so in die Zeit unten.
 */
export const REPEAT_LIMIT = 10

/**
 * Wie lange Wiederholungen eines Durchgangs zusammen dauern dürfen, bevor run.mjs keine weitere beginnt. Ein Teil der
 * Fake-Stufe brauchte im Nachtlauf vom 18.12.2026 unter Linux, macOS und Windows 2,5 bis 4,5 Minuten, sein Schritt
 * hat 12 (`timeout-minutes`); die letzte Wiederholung kann danach noch bis zu ihrer Frist (120 s) plus Start laufen.
 */
export const REPEAT_BUDGET_MS = 3 * 60_000

/**
 * MINIMAP_E2E_TRACE für den ersten Durchgang (`undefined`: wie gesetzt) und für die Wiederholung (`undefined`: keine).
 * @param {string | undefined} setting
 * @returns {{ first: string | undefined, repeat: string | undefined }}
 */
export function tracePasses(setting) {
  return setting === REPEAT_SETTING ? { first: '0', repeat: '1' } : { first: setting, repeat: undefined }
}

/**
 * Was außer gescheiterten Fällen im Urteil steht und mit Wiederholen nichts zu tun hat.
 * @param {Verdict} verdict
 */
const beyondCases = ({ outside, contract, invalid }) => outside.length + contract.length + invalid.length > 0

/**
 * Welche Fälle einzeln wiederholt werden: die gescheiterten. Nicht gelaufene, fehlende und übersprungene nicht (sie
 * haben keinen eigenen Fehler); ein Fehler außerhalb der Fälle, eine Abweichung vom Vertrag oder ein unlesbarer
 * Bericht verhindern die Wiederholung, ebenso mehr als `limit` gescheiterte Fälle.
 * @param {Verdict | undefined} verdict
 * @param {number} [limit]
 * @returns {RepeatPlan}
 */
export function repeatPlan(verdict, limit = REPEAT_LIMIT) {
  if (!verdict?.failed.length) return { reason: 'none' }
  if (beyondCases(verdict)) return { reason: 'beyond-cases' }
  if (verdict.failed.length > limit) return { reason: 'too-many', count: verdict.failed.length }
  return { cases: verdict.failed }
}

/**
 * Das Ergebnis einer Wiederholung aus ihrem Urteil: wieder rot, besteht (wackelt) oder lief nicht wie gewählt.
 * @param {Verdict | undefined} verdict
 * @returns {Exclude<RepeatOutcome, 'skipped'>}
 */
export function repeatOutcome(verdict) {
  if (!verdict || beyondCases(verdict) || verdict.missing.length || verdict.notRun.length) return 'not-run'
  if (verdict.failed.length) return 'red'
  return verdict.listed > 0 && verdict.passed === verdict.listed ? 'flaky' : 'not-run'
}

/**
 * Die Zeile vor der Wiederholung, oder `undefined` ohne gescheiterten Fall.
 * @param {RepeatPlan} plan
 * @returns {string | undefined}
 */
export function planLine(plan) {
  if ('cases' in plan) {
    const count = plan.cases.length
    return `${count} ${count === 1 ? 'Fall' : 'Fälle'} einzeln mit Trace wiederholt, nur zur Diagnose.`
  }
  if (plan.reason === 'beyond-cases')
    return 'Keine Wiederholung: Fehler außerhalb der Fälle, Abweichung vom Vertrag oder unlesbarer Bericht.'
  if (plan.reason === 'too-many')
    return `Keine Wiederholung: ${plan.count} Fälle gescheitert, mehr als ${REPEAT_LIMIT}, kein Einzelfall.`
  return undefined
}

/** @type {Record<RepeatOutcome, string>} */
export const OUTCOME_LABEL = {
  red: 'Auch einzeln rot',
  flaky: 'Wackelt (einzeln grün, ohne Trace)',
  'not-run': 'Einzeln nicht gelaufen',
  skipped: 'Nicht wiederholt (Zeit für Wiederholungen aufgebraucht)'
}

/**
 * Die Ausgabe nach der Wiederholung: je Fall das Ergebnis und wo sein Trace liegt.
 * @param {readonly RepeatedCase[]} entries
 * @returns {string[]}
 */
export function repeatLines(entries) {
  return [
    'Wiederholung einzeln mit Trace (nur zur Diagnose, der Lauf bleibt rot):',
    ...entries.map(({ path, outcome, output }) => {
      const where = { red: ` (Trace in ${output}/)`, 'not-run': ` (${output}/)`, flaky: '', skipped: '' }[outcome]
      return `  ${OUTCOME_LABEL[outcome]}: ${path}${where}`
    })
  ]
}

const RepeatedSchema = v.object({
  path: v.string(),
  outcome: v.picklist(['red', 'flaky', 'not-run', 'skipped']),
  output: v.string()
})

/**
 * Die Fälle aus der Zusammenfassung `<stufe>[-<teil>]-wiederholung.json`; ungültige Einträge fallen weg.
 * @param {unknown} summary
 * @returns {RepeatedCase[]}
 */
export function readRepeats(summary) {
  const parsed = v.safeParse(v.object({ cases: v.array(v.unknown()) }), summary)
  if (!parsed.success) return []
  return parsed.output.cases.flatMap((entry) => {
    const one = v.safeParse(RepeatedSchema, entry)
    return one.success ? [one.output] : []
  })
}
