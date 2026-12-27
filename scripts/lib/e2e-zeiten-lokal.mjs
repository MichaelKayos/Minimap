// Bausteine für `npm run e2e:zeiten` (scripts/dev/e2e-zeiten.mjs, testarchitektur/70), die `gh`-Antworten deuten.
// Getrennt von e2e-zeiten.mjs: Das braucht der Job im Workflow ohne npm ci, dies hier über ci-failures.mjs Valibot.
import { ghFailure, reasonText, runView } from './ci-failures.mjs'
import { timingsArtifacts } from './e2e-zeiten.mjs'

/**
 * Die Ausgabe eines `gh`-Aufrufs oder die Meldung, warum er scheiterte (erste Zeile von stderr dazu).
 * @param {{ error?: Error | undefined, status: number | null, stdout?: string | null, stderr?: string | null }} outcome
 * @returns {{ stdout: string } | { message: string }}
 */
export function ghOutcome({ error, status, stdout, stderr }) {
  if (!error && status === 0) return { stdout: stdout ?? '' }
  const text = stderr ?? ''
  const code = /** @type {NodeJS.ErrnoException | undefined} */ (error)?.code
  const detail = text.trim().split('\n')[0] ?? ''
  return { message: [reasonText(ghFailure({ code, status, stderr: text })), detail].filter(Boolean).join('\n') }
}

/**
 * Welche Artefakte eines Laufs zu laden sind, aus `gh run view --json databaseId,workflowName,url,jobs` und den
 * Namen der Artefakte (eine Zeile je Name); sonst die Meldung, warum keins.
 * @param {number} id
 * @param {unknown} view
 * @param {string} names
 * @returns {{ label: string, artifacts: string[] } | { message: string }}
 */
export function planDownload(id, view, names) {
  const run = runView(view)
  if (!run) return { message: `gh run view ${id}: Antwort ohne Lauf.` }
  const label = `Lauf ${id} (${run.workflowName ?? '?'})`
  const artifacts = timingsArtifacts(names.split('\n'))
  return artifacts.length ? { label, artifacts } : { message: `${label} hat keine Diagnose-Artefakte der Linux-Teile.` }
}
