/**
 * `report_result` im Hauptprozess (design-studio/24, N4, S8, Spike 07 §3.1):
 * Der Auftrag muss an genau diese Session gegangen sein und die Rückmeldung
 * enthalten. Dann schreibt der Hauptprozess die Agentennotiz unter
 * `## Ergebnis` in die Auftragsdatei, mit `update` gegen den gelesenen Stand
 * (`expect`). Die Rückmeldung auf „Zur Prüfung“ setzt danach derselbe Weg wie
 * beim Dateiweg (`handoff-results.ts`, design-studio/18), sobald er die Datei
 * neu liest. Der MCP-Prozess schreibt nie selbst.
 *
 * Was an der Auftragsdatei scheitert, hat einen eigenen Grund: `gone` (sie fehlt),
 * `busy` (sie ändert sich gerade oder ist gesperrt; noch einmal melden lohnt),
 * `failed` (Lesen oder Schreiben geht nicht). `invalid` heißt nur: falsche Angaben.
 *
 * Prüfnachweis (agent-driven-interactions/63): Die Antwort nennt die zuletzt geprüfte Fassung des Prototyps und zählt
 * nur die App-geprüften Belege dieser Fassung; ohne solche bleibt sie „nicht geprüft“. Ein Beleg einer früheren
 * Fassung bürgt nicht für die neue.
 */
import { childEntry, type AbsolutePath, type EntryPath, type SessionId } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import type { HandoffRecord } from '../../shared/studio/handoff'
import type { HandoffBodyWords } from '../../shared/studio/handoff-result'
import { withAgentNote } from '../../shared/studio/handoff-result-write'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { ReportResultInput } from '../../shared/studio/studio-tool'
import type { EnvironmentFiles, UpdateResult } from '../ports/environment-files'
import type { FileReason } from '../../shared/file-problem'
import type { Logger } from '../ports/logger'
import type { HandoffJournal } from '../ports/studio-profile'
import { HANDOFFS_FOLDER } from './handoff-read'

type Answer = { ok: true; result?: unknown } | { reason: StudioRefusal }

/** Was `report_result` von den Dateien braucht: lesen und gegen den gelesenen Stand schreiben. */
export interface ReportFiles {
  readText: EnvironmentFiles['readText']
  update(
    environment: AbsolutePath,
    entry: EntryPath,
    change: () => string,
    options: { expect: { version: string } }
  ): Promise<UpdateResult>
}

interface ReportParts {
  files: ReportFiles
  journal: Pick<HandoffJournal, 'of'>
  /** Die Wörter, mit denen die Zeilen entstehen, und alle, in denen die Datei entstanden sein kann. */
  words(): { write: HandoffBodyWords; known: readonly HandoffBodyWords[] }
  log: Pick<Logger, 'error'>
  /** Die zuletzt gültig geprüfte Fassung des Prototyps unter diesem Grant (agent-driven-interactions/63). */
  checkedVersion?: ((grantId: string, prototype: string) => number | undefined) | undefined
}

/** So oft versucht es das Schreiben, wenn die Datei sich zwischen Lesen und Schreiben ändert. */
const ATTEMPTS = 3

/** Der Grund für den Agenten zu einem Dateiproblem. */
function fileRefusal(reason: FileReason): StudioRefusal {
  if (reason === 'missing' || reason === 'not-a-file' || reason === 'outside') return 'gone'
  return reason === 'changed' || reason === 'locked' ? 'busy' : 'failed'
}

/** Was die App für die geprüfte Fassung belegt hat: die Fassung, bestandene und gescheiterte Belege. */
function proof(parts: ReportParts, grant: { id?: string | undefined }, record: HandoffRecord) {
  const version = grant.id === undefined ? undefined : parts.checkedVersion?.(grant.id, record.prototype)
  if (version === undefined) return { check: 'unchecked' as const }
  const ofVersion = (record.checks ?? []).filter((check) => check.version === version)
  const passed = ofVersion.filter((check) => check.passed).length
  const failed = ofVersion.length - passed
  // „geprüft“ nur mit bestandenem Beleg und ohne gescheiterten in derselben Fassung.
  return { check: passed && !failed ? ('checked' as const) : ('unchecked' as const), version, passed, failed }
}

export async function reportResult(
  parts: ReportParts,
  grant: { id?: string | undefined; environment: AbsolutePath; root: AbsolutePath; session: SessionId },
  input: ReportResultInput
): Promise<Answer> {
  const record = parts.journal.of(grant.environment).find(({ id }) => id === input.task)
  if (!record) return { reason: 'invalid' }
  if (record.session !== grant.session) return { reason: 'foreign-session' }
  if (!record.notes.includes(input.feedback)) return { reason: 'invalid' }
  const root = record.where === 'window' ? grant.environment : gitFolder(grant.root)
  const entry = childEntry(HANDOFFS_FOLDER, `${record.id}.md`)
  if (!entry) return { reason: 'invalid' }
  const { write, known } = parts.words()
  const reported = {
    note: input.feedback,
    change: input.change,
    files: input.files,
    openPoints: input.openPoints,
    check: input.check
  }
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const read = await parts.files.readText(root, entry)
    if ('reason' in read) {
      parts.log.error('Ergebnis aus report_result', `${record.id}: ${read.reason}`)
      return { reason: fileRefusal(read.reason) }
    }
    const text = withAgentNote(read.text, write, known, reported)
    const written = await parts.files.update(root, entry, () => text, { expect: { version: read.version } })
    if (!('reason' in written)) {
      return {
        ok: true,
        result: { accepted: true, task: record.id, feedback: input.feedback, ...proof(parts, grant, record) }
      }
    }
    if (written.reason !== 'changed') {
      parts.log.error('Ergebnis aus report_result', `${record.id}: ${written.reason}`)
      return { reason: fileRefusal(written.reason) }
    }
  }
  return { reason: 'busy' }
}
