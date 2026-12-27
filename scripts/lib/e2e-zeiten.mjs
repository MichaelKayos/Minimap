// Neue E2E-Zeiten als GitHub-Issue statt als Pull Request (testarchitektur/70): Der Nachtlauf meldet eine Verschiebung der
// Teile über SHIFT_LIMIT (scripts/nachtlauf/zeiten-melden.mjs), `npm run e2e:zeiten -- <lauf-id> …`
// (scripts/dev/e2e-zeiten.mjs) schreibt die Zeiten dieser Läufe lokal nach tests/e2e/timings.json.
// Pur und ohne Abhängigkeiten: Der Job im Workflow hat nur Node, kein npm ci.

/** Label der Issues; nicht `nachtlauf`, sonst übernähme `npm run nachtlauf:tickets` sie als Bug. */
export const TIMINGS_LABEL = 'e2e-zeiten'

const TITLE = 'E2E-Zeiten nachziehen'

/** Die Diagnose-Artefakte der Teile der Fake-Stufe unter Linux (electron-e2e-plattform.yml). */
const PART_ARTIFACT = /^electron-e2e-diagnostics-linux-\d+$/

/**
 * Die Läufe aus den Argumenten: IDs oder Links auf `/actions/runs/<id>`.
 * @param {readonly string[]} values
 * @returns {number[] | { reason: 'missing-run' } | { reason: 'invalid-run', value: string }}
 */
export function parseRunIds(values) {
  if (!values.length) return { reason: 'missing-run' }
  /** @type {number[]} */
  const ids = []
  for (const value of values) {
    const id = /\/actions\/runs\/(\d+)/.exec(value)?.[1] ?? /^(\d+)$/.exec(value.trim())?.[1]
    if (!id) return { reason: 'invalid-run', value }
    ids.push(Number(id))
  }
  return ids
}

/**
 * Welche Artefakte eines Laufs die Zeiten tragen: die Teile unter Linux, sortiert.
 * @param {readonly string[]} names
 * @returns {string[]}
 */
export function timingsArtifacts(names) {
  return names.filter((name) => PART_ARTIFACT.test(name)).sort()
}

/**
 * Sekunden je Teil aus einer Ausgabe von scripts/measure/e2e-timings.mjs (`159,162,157`); sonst `undefined`.
 * @param {string} text
 * @returns {number[] | undefined}
 */
export function parseParts(text) {
  const parts = text.split(',').map((part) => part.trim())
  return parts.every((part) => /^\d+$/.test(part)) ? parts.map(Number) : undefined
}

/**
 * Das älteste offene Issue aus den Zeilen von `gh api … --jq '.[].number'`, sonst `undefined`.
 * @param {string} text
 * @returns {number | undefined}
 */
export function openIssueNumber(text) {
  const numbers = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+$/.test(line))
    .map(Number)
  return numbers.length ? Math.min(...numbers) : undefined
}

/** @param {number} before @param {number} after */
function change(before, after) {
  const percent = Math.round(((after - before) / Math.max(before, 1)) * 100)
  return percent < 0 ? `−${-percent} %` : `+${percent} %`
}

/**
 * Der Text eines Issues oder Kommentars: je Teil bisher und neu, der Lauf und der Befehl zum Übernehmen.
 * @param {{ before: readonly number[], after: readonly number[], shift: number }} shift
 * @param {{ id: number, url: string }} run
 */
function report({ before, after, shift }, run) {
  const rows = after.map((seconds, index) => {
    const old = before[index] ?? 0
    return `| ${index + 1} | ${old} s | ${seconds} s | ${change(old, seconds)} |`
  })
  return [
    `Der Nachtlauf ${run.url} verschiebt einen Teil der Fake-Stufe um ${shift} % (testarchitektur/70). Teile nach bisheriger und nach neuer Teilung, beide in den neuen Zeiten:`,
    '',
    '| Teil | bisher | neu | Änderung |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    'Übernehmen (schreibt `tests/e2e/timings.json`; mehrere Läufe aus den Kommentaren ergeben den Median):',
    '',
    '```sh',
    `npm run e2e:zeiten -- ${run.id}`,
    '```'
  ].join('\n')
}

/**
 * Ein neues Issue oder ein Kommentar an das offene.
 * @param {number | undefined} open Nummer des offenen Issues mit TIMINGS_LABEL
 * @param {{ before: readonly number[], after: readonly number[], shift: number }} shift
 * @param {{ id: number, url: string }} run
 * @returns {{ action: 'create', title: string, body: string } | { action: 'comment', number: number, body: string }}
 */
export function planTimingsIssue(open, shift, run) {
  const body = report(shift, run)
  return open === undefined ? { action: 'create', title: TITLE, body } : { action: 'comment', number: open, body }
}
