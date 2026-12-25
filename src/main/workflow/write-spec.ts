/**
 * Schreibt `spec.md` der Features: bearbeiten und Epics zuordnen. Jede
 * Änderung gilt nur für den gelesenen Stand der Datei.
 */
import { childEntry, type EntryPath, type SessionId } from '../../shared/brands'
import { type EpicAssignment, type Feature, type FeatureEditResult, type Ticket } from '../../shared/workflow/model'
import { isFolderName } from '../../shared/workflow/board-folders'
import {
  assignedEpicSpec,
  editedFeatureSpec,
  linkedSessionSpec,
  unlinkedSessionSpec,
  type FeatureMarkChanges
} from '../../shared/workflow/write-plan'
import type { BoardWrite } from './board'
import { writeOutcome, type WriteOutcome } from './entries'

/** Das Feature samt allen Tickets, oder warum es nicht geht. */
export async function findFeature(
  { state, files, environmentPath, config }: BoardWrite,
  id: string
): Promise<{ feature: Feature; tickets: Ticket[] } | { kind: 'refused'; reason: 'gone' | 'outside' }> {
  const { features, tickets } = await state.readWorkflow(files, environmentPath, config.root)
  const feature = features.find((one) => one.id === id)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await files.kind(environmentPath, feature.path)) === 'object')
    return { kind: 'refused', reason: 'outside' }
  return { feature, tickets }
}

/**
 * „Feature bearbeiten“: Name und Beschreibung in `spec.md`, wenn sie noch den
 * Stand `hash` hat (leer: Es gab keine). Der Ordner bleibt, wie er ist.
 * `epic` (workflow-board/50): fehlt es, bleibt die Zeile `epic:`, wie sie ist;
 * `''` entfernt sie, eine ID setzt sie. Die Markierungen (`FeatureMarkChanges`) ebenso:
 * fehlt eine, bleibt sie, wie sie ist; sonst setzt oder entfernt es sie.
 */
export async function editFeature(
  write: BoardWrite,
  input: {
    feature: string
    hash: string
    title: string
    description: string
    epic?: string | undefined
  } & FeatureMarkChanges
): Promise<FeatureEditResult> {
  if (!isFolderName(input.feature) || !input.title.trim()) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(write, input.feature)
  if ('kind' in found) return found
  const { feature } = found
  return writeFeatureSpec(write, childEntry(feature.path, 'spec.md'), input.hash, (current) =>
    editedFeatureSpec(current, feature, input, write.language)
  )
}

/**
 * Schreibt, was `next` aus `spec.md` macht, wenn sie noch den Stand `hash` hat
 * (leer: Es gab keine; dann entsteht sie). Ohne Änderung (`undefined` oder
 * gleicher Text) bleibt die Datei.
 */
async function writeFeatureSpec(
  { files, environmentPath }: Pick<BoardWrite, 'files' | 'environmentPath'>,
  spec: EntryPath,
  hash: string,
  next: (current: string | undefined) => string | undefined
): Promise<FeatureEditResult> {
  let wanted: string | undefined
  const result = await files.update(
    environmentPath,
    spec,
    (current) => {
      wanted = next(current)
      return wanted
    },
    { expect: hash === '' ? 'absent' : { version: hash } }
  )
  // Für eine fehlende `spec.md` nichts zu tun (`assignedEpicSpec` beim Entfernen).
  if ('reason' in result && result.reason === 'missing' && wanted === undefined) return { kind: 'saved' }
  return featureOutcome(writeOutcome(result, spec))
}

/** Das Ergebnis im Vertrag; entstand die Datei inzwischen, ist das eine Änderung. */
export function featureOutcome(outcome: WriteOutcome): FeatureEditResult {
  if (outcome.kind === 'saved') return { kind: 'saved' }
  if (outcome.kind === 'refused') return { kind: 'refused', reason: 'outside' }
  return outcome.kind === 'failed' ? outcome : { kind: 'changed' }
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
  write: BoardWrite,
  input: { epic: string; features: readonly { feature: string; hash: string }[] }
): Promise<EpicAssignment[]> {
  const { state, files, environmentPath, config } = write
  const { features } = await state.readWorkflow(files, environmentPath, config.root)
  const results: EpicAssignment[] = []
  for (const { feature: id, hash } of input.features) {
    results.push({
      feature: id,
      result: await assignEpicTo(
        write,
        features.find((one) => one.id === id),
        hash,
        input.epic
      )
    })
  }
  return results
}

async function assignEpicTo(
  write: BoardWrite,
  feature: Feature | undefined,
  hash: string,
  epic: string
): Promise<FeatureEditResult> {
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await write.files.kind(write.environmentPath, feature.path)) === 'object')
    return { kind: 'refused', reason: 'outside' }
  return writeFeatureSpec(write, childEntry(feature.path, 'spec.md'), hash, (current) =>
    assignedEpicSpec(current, feature, epic, write.language)
  )
}

/**
 * „Mit Feature verknüpfen“ (sessions/54): die Session in `sessions:` der
 * `spec.md`, ohne `spec.md` in einer neuen. Die Verknüpfung ergänzt nur;
 * darum gilt sie für den Stand, den die Datei beim Schreiben hat, nicht für
 * den gelesenen der Oberfläche. Steht die Session schon dort, bleibt die Datei.
 */
export async function linkFeatureSession(
  write: BoardWrite,
  input: { feature: string; sessionId: SessionId }
): Promise<FeatureEditResult> {
  if (!isFolderName(input.feature)) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(write, input.feature)
  if ('kind' in found) return found
  const { feature } = found
  const spec = childEntry(feature.path, 'spec.md')
  const result = await write.files.update(
    write.environmentPath,
    spec,
    (current) => linkedSessionSpec(current, feature, input.sessionId, write.language),
    { create: true }
  )
  return featureOutcome(writeOutcome(result, spec))
}

/**
 * „Verknüpfung lösen“ oder Umhängen (sessions/55): entfernt die IDs aus
 * `sessions:` der `spec.md`, auf dem Stand beim Schreiben. Ohne `spec.md` oder
 * ohne die IDs bleibt alles, wie es ist.
 */
export async function unlinkFeatureSession(
  write: BoardWrite,
  input: { feature: string; sessionIds: readonly SessionId[] }
): Promise<FeatureEditResult> {
  if (!isFolderName(input.feature)) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(write, input.feature)
  if ('kind' in found) return found
  const spec = childEntry(found.feature.path, 'spec.md')
  const result = await write.files.update(write.environmentPath, spec, (current) =>
    unlinkedSessionSpec(current, input.sessionIds)
  )
  if ('reason' in result && result.reason === 'missing') return { kind: 'saved' }
  return featureOutcome(writeOutcome(result, spec))
}
