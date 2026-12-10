/**
 * Epics schreiben (workflow-board/50): Einträge in `epics` der Workflow-Konfiguration
 * (über dasselbe Speichern mit Schutz gegen gleichzeitige Änderungen wie „Workflow
 * konfigurieren“) und die Zeile `epic:` in den `spec.md` der Features. Die
 * Aufrufer sind die Dialoge; sie bekommen Ergebnisse mit fertigem Text.
 */
import type { EpicAssignment, Feature, WorkflowConfig, WorkflowEpic } from '../../../shared/workflow/model'
import { isEpicId, MAX_EPICS } from '../../../shared/workflow/config'
import { newEpicId, unlistedEpicIds } from '../../../shared/workflow/epics'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { errorText } from '../errors/readable-error'

type ConfigOutcome = { kind: 'saved' } | { kind: 'invalid' } | { kind: 'changed' | 'failed'; message: string }

/** `ok`: geschrieben; sonst der Text für den Dialog. */
type EpicWrite = { ok: true; id: string } | { ok: false; message: string }

/** Ergebnis von „Epic löschen“: `failed` nennt die Features, bei denen `epic:` stehen blieb. */
type EpicRemoval = { ok: true; failed: string[]; members: number } | { ok: false; message: string }

/** Ergebnis des Zuordnens: `failed` nennt die Features, deren `spec.md` unverändert blieb. */
type EpicAssigned = { ok: true; saved: number; failed: string[]; failedIds: string[] } | { ok: false; message: string }

interface Deps {
  config: () => WorkflowConfig | undefined
  features: () => readonly Feature[]
  saveConfig: (next: WorkflowConfig) => Promise<ConfigOutcome>
}

/** Beschreibung: „ein Satz ohne Markdown“, also ohne Zeilenumbrüche. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

export function epicActions({ config, features, saveConfig }: Deps) {
  const epicsNow = (): WorkflowEpic[] => [...(config()?.epics ?? [])]

  /** Vergeben sind die IDs in `epics` und die aus `epic:`-Zeilen ohne Eintrag (Entscheidung 10). */
  const takenIds = (): string[] => [...epicsNow().map(({ id }) => id), ...unlistedEpicIds(features(), epicsNow())]

  /** Die ID, die ein neues Epic mit diesem Titel bekäme, für die Vorschau im Dialog. */
  const idFor = (title: string): string => newEpicId(oneLine(title), takenIds())

  /** Schreibt die Liste `epics` in die Konfiguration, die gilt (Repository oder lokal). */
  async function writeEpics(next: WorkflowEpic[]): Promise<{ ok: true } | { ok: false; message: string }> {
    const current = config()
    const text = m().workflow.epic
    if (!current) return { ok: false, message: text.notReady }
    const outcome = await saveConfig({ ...current, epics: next }).catch((error: unknown) => ({
      kind: 'failed' as const,
      message: errorText(error)
    }))
    if (outcome.kind === 'saved') return { ok: true }
    return { ok: false, message: outcome.kind === 'invalid' ? text.invalid : outcome.message }
  }

  /**
   * Legt ein Epic an: ID aus dem Titel (nie vergeben), ans Ende der Liste. `id`
   * trägt ein Epic ein, das nur über `epic:` bekannt ist.
   */
  async function addEpic(title: string, description: string, id?: string): Promise<EpicWrite> {
    const text = m().workflow.epic
    const existing = epicsNow()
    if (id && existing.some((one) => one.id === id)) return { ok: true, id }
    // Eine von Hand geschriebene `epic:`-Zeile kann eine ID tragen, die in `epics` nicht stehen darf.
    if (id && !isEpicId(id)) return { ok: false, message: text.invalidId(id) }
    if (existing.length >= MAX_EPICS) return { ok: false, message: text.tooMany }
    const entry = { id: id ?? idFor(title), title: oneLine(title), description: oneLine(description) }
    const written = await writeEpics([...existing, entry])
    return written.ok ? { ok: true, id: entry.id } : written
  }

  /** Titel und Beschreibung eines Epics ändern; die ID und alle `spec.md` bleiben. */
  async function changeEpic(id: string, title: string, description: string): Promise<EpicWrite> {
    // Ein inzwischen gelöschtes Epic käme nicht wieder, und „gespeichert“ wäre gelogen.
    if (!epicsNow().some((one) => one.id === id)) return { ok: false, message: m().workflow.epic.gone }
    const next = epicsNow().map((one) =>
      one.id === id ? { ...one, title: oneLine(title), description: oneLine(description) } : one
    )
    const written = await writeEpics(next)
    return written.ok ? { ok: true, id } : written
  }

  /**
   * Nimmt ein Epic wieder heraus, das ein Dialog eben angelegt hat, wenn sein
   * Feature nicht geschrieben wurde: nur, solange es noch kein Feature hat.
   */
  async function discardEmptyEpic(id: string): Promise<void> {
    if (features().some((one) => one.epic === id) || !epicsNow().some((one) => one.id === id)) return
    await writeEpics(epicsNow().filter((one) => one.id !== id))
  }

  /** `epic:` in diesen Features setzen (`epic` leer: entfernen). Der Stand je Feature ist der gelesene (`specHash`). */
  async function assign(ids: readonly string[], epic: string): Promise<EpicAssigned> {
    const known = features()
    const wanted = ids.flatMap((id) => known.find((one) => one.id === id) ?? [])
    if (epic && !isEpicId(epic)) return { ok: false, message: m().workflow.epic.invalidId(epic) }
    if (!wanted.length) return { ok: true, saved: 0, failed: [], failedIds: [] }
    try {
      const results: EpicAssignment[] = await api.workflow.assignEpic({
        epic,
        features: wanted.map((one) => ({ feature: one.id, hash: one.specHash }))
      })
      const failedIds = results.filter(({ result }) => result.kind !== 'saved').map(({ feature }) => feature)
      const failed = failedIds.map((id) => known.find((one) => one.id === id)?.title ?? id)
      return { ok: true, saved: results.length - failed.length, failed, failedIds }
    } catch (error) {
      return { ok: false, message: m().workflow.ticket.writeFailed(errorText(error)) }
    }
  }

  /**
   * Löscht ein Epic: erst der Eintrag (scheitert das, bleibt alles, wie es ist),
   * dann die Zeile `epic:` aus jeder `spec.md` seiner Features. Scheitert eine,
   * ist der Eintrag trotzdem weg, und `failed` nennt das Feature.
   */
  async function removeEpic(id: string): Promise<EpicRemoval> {
    const members = features().filter((one) => one.epic === id)
    const written = await writeEpics(epicsNow().filter((one) => one.id !== id))
    if (!written.ok) return written
    if (!members.length) return { ok: true, failed: [], members: 0 }
    const result = await assign(
      members.map(({ id: feature }) => feature),
      ''
    )
    if (!result.ok) return { ok: true, failed: members.map(({ title }) => title), members: members.length }
    return { ok: true, failed: result.failed, members: members.length }
  }

  return { idFor, addEpic, changeEpic, assign, removeEpic, discardEmptyEpic }
}
