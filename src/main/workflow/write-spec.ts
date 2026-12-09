/**
 * Schreibt `spec.md` der Features: bearbeiten und Epics zuordnen. Jede
 * Änderung gilt nur für den gelesenen Stand der Datei.
 */
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import {
  type EpicAssignment,
  type Feature,
  type FeatureEditResult,
  type Ticket,
  type WorkflowConfig
} from '../../shared/workflow/model'
import { joinPath } from '../../shared/workflow/paths'
import { assignedEpicSpec, editedFeatureSpec, isFolderName } from '../../shared/workflow/write-plan'
import type { EnvironmentFiles, TextVersion } from '../ports/environment-files'
import { readWorkflow } from './read'
import { queueKey, readEntry, serially } from './write-queue'

/** Das Feature samt allen Tickets, oder warum es nicht geht. */
export async function findFeature(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  id: string
): Promise<{ feature: Feature; tickets: Ticket[] } | { kind: 'refused'; reason: 'gone' | 'outside' }> {
  const { features, tickets } = await readWorkflow(files, environmentPath, config.root)
  const feature = features.find((one) => one.id === id)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await files.kind(environmentPath, feature.path)) === 'object')
    return { kind: 'refused', reason: 'outside' }
  return { feature, tickets }
}

/**
 * Schreibt `spec.md` neu, aber nur, wenn sie noch `current` ist, oder legt sie
 * an, wenn es sie nicht gab. Sonst `'changed'`, und die Datei bleibt; bei
 * einem Fehler dessen Meldung.
 */
export async function writeSpec(
  files: EnvironmentFiles,
  environmentPath: string,
  spec: string,
  current: TextVersion | undefined,
  next: string
): Promise<'saved' | 'changed' | { problem: FileProblem }> {
  const written =
    current === undefined
      ? await files.createExclusive(environmentPath, spec, next)
      : await files.writeText(environmentPath, spec, next, { version: current.version })
  if ('version' in written) return 'saved'
  return written.reason === 'changed' || written.reason === 'exists'
    ? 'changed'
    : { problem: fileProblem(written.reason, spec) }
}

/**
 * „Feature bearbeiten“: Name und Beschreibung in `spec.md`, wenn sie noch den
 * Stand `hash` hat (leer: Es gab keine). Der Ordner bleibt, wie er ist.
 * `epic` (workflow-board/50): fehlt es, bleibt die Zeile `epic:`, wie sie ist;
 * `''` entfernt sie, eine ID setzt sie.
 */
export async function editFeature(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; hash: string; title: string; description: string; epic?: string | undefined },
  language: Language
): Promise<FeatureEditResult> {
  if (!isFolderName(input.feature) || !input.title.trim()) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(files, environmentPath, config, input.feature)
  if ('kind' in found) return found
  const { feature } = found
  return writeFeatureSpec(files, environmentPath, joinPath(feature.path, 'spec.md'), input.hash, (current) =>
    editedFeatureSpec(current, feature, input, language)
  )
}

/**
 * Liest `spec.md`, prüft den Stand `hash` (leer: Es gab keine) und schreibt,
 * was `next` daraus macht; ohne Änderung (`undefined` oder gleicher Text) bleibt die Datei.
 */
function writeFeatureSpec(
  files: EnvironmentFiles,
  environmentPath: string,
  spec: string,
  hash: string,
  next: (current: string | undefined) => string | undefined
): Promise<FeatureEditResult> {
  return serially(queueKey(environmentPath, spec), async (): Promise<FeatureEditResult> => {
    const current = await readEntry(files, environmentPath, spec)
    if ((current?.version ?? '') !== hash) return { kind: 'changed' }
    const text = next(current?.text)
    if (text === undefined || text === current?.text) return { kind: 'saved' }
    const written = await writeSpec(files, environmentPath, spec, current, text)
    return typeof written === 'string' ? { kind: written } : { kind: 'failed', ...written.problem }
  })
}

/**
 * „Features zuordnen“, „Epic …“, „Aus Epic entfernen“ und das Löschen eines
 * Epics (workflow-board/50): setzt in der `spec.md` jedes Features nur die
 * Zeile `epic:` (`epic` leer: entfernt sie); Titel, Beschreibung und der Rest
 * der Datei bleiben. Jedes Feature hat seinen gelesenen Stand `hash`; hat sich
 * seine `spec.md` geändert, bleibt sie, wie sie ist, und das Ergebnis sagt
 * `changed`. Ein Feature ohne `spec.md` bekommt eine mit Titel, Beschreibung
 * und Epic; beim Entfernen gibt es dort nichts zu tun. Ein Fehler bei einem
 * Feature hält die anderen nicht auf.
 */
export async function assignEpic(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  input: { epic: string; features: readonly { feature: string; hash: string }[] },
  language: Language
): Promise<EpicAssignment[]> {
  const { features } = await readWorkflow(files, environmentPath, config.root)
  const results: EpicAssignment[] = []
  for (const { feature: id, hash } of input.features) {
    results.push({
      feature: id,
      result: await assignEpicTo(
        files,
        environmentPath,
        features.find((one) => one.id === id),
        hash,
        input.epic,
        language
      )
    })
  }
  return results
}

async function assignEpicTo(
  files: EnvironmentFiles,
  environmentPath: string,
  feature: Feature | undefined,
  hash: string,
  epic: string,
  language: Language
): Promise<FeatureEditResult> {
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await files.kind(environmentPath, feature.path)) === 'object')
    return { kind: 'refused', reason: 'outside' }
  return writeFeatureSpec(files, environmentPath, joinPath(feature.path, 'spec.md'), hash, (current) =>
    assignedEpicSpec(current, feature, epic, language)
  )
}
