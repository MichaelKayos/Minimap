/**
 * Epics schreiben (workflow-board/50): Einträge in `epics` der Workflow-Konfiguration
 * (über die Schlange aller Schreibvorgänge der Konfiguration, `workflow-config-writes.ts`;
 * die neue Liste entsteht erst dort aus dem Stand nach dem vorigen) und die Zeile
 * `epic:` in den `spec.md` der Features. Die Aufrufer sind die Dialoge; sie
 * bekommen Ergebnisse mit fertigem Text.
 */
import type { EpicAssignment, Feature, WorkflowConfig, WorkflowEpic } from '../../../shared/workflow/model'
import type { ConfigBuild } from './workflow-config-writes'
import { isEpicId, MAX_EPICS } from '../../../shared/workflow/config'
import { newEpicId, unlistedEpicIds } from '../../../shared/workflow/epics'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { errorText } from '../errors/readable-error'
import { oneLine } from '../workflow/epic-field'

type ConfigOutcome = { kind: 'saved' } | { kind: 'invalid' } | { kind: 'changed' | 'failed'; message: string }

/** `ok`: geschrieben; sonst der Text für den Dialog. */
type EpicWrite = { ok: true; id: string } | { ok: false; message: string }

/** Ergebnis von „Epic löschen“: `failed` nennt die Features, bei denen `epic:` stehen blieb. */
type EpicRemoval = { ok: true; failed: string[]; members: number } | { ok: false; message: string }

/** Ergebnis des Zuordnens: `failed` nennt die Features, deren `spec.md` unverändert blieb. */
type EpicAssigned = { ok: true; saved: number; failed: string[]; failedIds: string[] } | { ok: false; message: string }

/** Warum die Liste `epics` nicht geschrieben wird: noch keine Konfiguration, das Epic ist weg, zu viele. */
type EpicRefusal = 'not-ready' | 'gone' | 'too-many'

interface Deps {
  config: () => WorkflowConfig | undefined
  features: () => readonly Feature[]
  update: (build: ConfigBuild<EpicRefusal>) => Promise<ConfigOutcome | { kind: 'refused'; reason: EpicRefusal }>
}

/** Die neue Liste aus der geltenden, wenn der Schreibvorgang dran ist; `reason`: nichts schreiben. */
type EpicsChange = (epics: WorkflowEpic[]) => WorkflowEpic[] | { reason: EpicRefusal }

export function epicActions({ config, features, update }: Deps) {
  const epicsNow = (): WorkflowEpic[] => [...(config()?.epics ?? [])]

  /** Vergeben sind die IDs in `epics` und die aus `epic:`-Zeilen ohne Eintrag (Entscheidung 10). */
  const takenIds = (): string[] => [...epicsNow().map(({ id }) => id), ...unlistedEpicIds(features(), epicsNow())]

  /** Die ID, die ein neues Epic mit diesem Titel bekäme, für die Vorschau im Dialog. */
  const idFor = (title: string): string => newEpicId(oneLine(title), takenIds())

  const refusalText: Record<EpicRefusal, () => string> = {
    'not-ready': () => m().workflow.epic.notReady,
    gone: () => m().workflow.epic.gone,
    'too-many': () => m().workflow.epic.tooMany
  }

  /** Schreibt die Liste `epics` in die Konfiguration, die gilt (Repository oder lokal). */
  async function writeEpics(change: EpicsChange): Promise<{ ok: true } | { ok: false; message: string }> {
    const text = m().workflow.epic
    const outcome = await update((current) => {
      if (!current) return { reason: 'not-ready' }
      const next = change([...current.epics])
      return 'reason' in next ? next : { ...current, epics: next }
    }).catch((error: unknown) => ({ kind: 'failed' as const, message: errorText(error) }))
    if (outcome.kind === 'saved') return { ok: true }
    if (outcome.kind === 'refused') return { ok: false, message: refusalText[outcome.reason]() }
    return { ok: false, message: outcome.kind === 'invalid' ? text.invalid : outcome.message }
  }

  /**
   * Legt ein Epic an: ID aus dem Titel (nie vergeben), ans Ende der Liste. `id`
   * trägt ein Epic ein, das nur über `epic:` bekannt ist.
   */
  async function addEpic(title: string, description: string, id?: string): Promise<EpicWrite> {
    const text = m().workflow.epic
    if (id && epicsNow().some((one) => one.id === id)) return { ok: true, id }
    // Eine von Hand geschriebene `epic:`-Zeile kann eine ID tragen, die in `epics` nicht stehen darf.
    if (id && !isEpicId(id)) return { ok: false, message: text.invalidId(id) }
    let made = id ?? ''
    const written = await writeEpics((epics) => {
      if (id && epics.some((one) => one.id === id)) return epics
      if (epics.length >= MAX_EPICS) return { reason: 'too-many' }
      const taken = [...epics.map((one) => one.id), ...unlistedEpicIds(features(), epics)]
      made = id ?? newEpicId(oneLine(title), taken)
      return [...epics, { id: made, title: oneLine(title), description: oneLine(description), features: [] }]
    })
    return written.ok ? { ok: true, id: made } : written
  }

  /** Titel und Beschreibung eines Epics ändern; die ID und alle `spec.md` bleiben. */
  async function changeEpic(id: string, title: string, description: string): Promise<EpicWrite> {
    const written = await writeEpics((epics) =>
      // Ein inzwischen gelöschtes Epic käme nicht wieder, und „gespeichert“ wäre gelogen.
      epics.some((one) => one.id === id)
        ? epics.map((one) =>
            one.id === id ? { ...one, title: oneLine(title), description: oneLine(description) } : one
          )
        : { reason: 'gone' }
    )
    return written.ok ? { ok: true, id } : written
  }

  /**
   * Nimmt ein Epic wieder heraus, das ein Dialog eben angelegt hat, wenn sein
   * Feature nicht geschrieben wurde: nur, solange es noch kein Feature hat.
   */
  async function discardEmptyEpic(id: string): Promise<void> {
    if (features().some((one) => one.epic === id) || !epicsNow().some((one) => one.id === id)) return
    await writeEpics((epics) =>
      features().some((one) => one.epic === id) || !epics.some((one) => one.id === id)
        ? { reason: 'gone' }
        : epics.filter((one) => one.id !== id)
    )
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
    const written = await writeEpics((epics) => epics.filter((one) => one.id !== id))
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
