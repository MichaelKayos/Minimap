import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import { api } from '../app/api'

/** Eine Ablehnung beim Lesen eines Arbeitsstands, wie die Stores sie zeigen. */
export type ContextProblem = Exclude<WorkContextAccess<never>, { value: never }>

/** Ein gescheiterter Aufruf gilt wie ein nicht nutzbarer Bestand. */
export const orStorage = async <T>(reply: Promise<T>): Promise<T | { reason: 'storage' }> =>
  (await reply.catch(() => undefined)) ?? { reason: 'storage' }

/** Die Vorgangs-ID zu `key`: Eine Wiederholung derselben Änderung schickt dieselbe ID. */
export function operationOf(operations: Map<string, string>, key: string): string {
  const known = operations.get(key) ?? crypto.randomUUID()
  operations.set(key, known)
  return known
}

/** Kombinationsentwürfe je Konflikt oder Vorschlag; `drafts` ist der Ref des Stores. */
export function combineDrafts(drafts: { value: Record<string, string> }) {
  return {
    startCombine(id: string, text: string): void {
      drafts.value = { ...drafts.value, [id]: drafts.value[id] ?? text }
    },
    setCombine(id: string, text: string): void {
      drafts.value = { ...drafts.value, [id]: text }
    },
    /** Abbrechen: Der Entwurf entfällt, beide Fassungen bleiben unberührt. */
    endCombine(id: string): void {
      const { [id]: _gone, ...rest } = drafts.value
      drafts.value = rest
    }
  }
}

/** Inhalt, Rechte, Struktur und Zustand eines Stands haben sich geändert; gibt die Abmeldungen zurück. */
export function onContextChanges(changed: (id: string) => void) {
  return [
    api.workContexts.onChanged(({ id }) => changed(id)),
    api.workContexts.onAccessChanged(({ id }) => changed(id)),
    api.workContexts.onStructureChanged(({ id }) => changed(id)),
    api.workContexts.onLifecycleChanged(({ id }) => changed(id))
  ]
}

/** Ändert sich der gezeigte Stand, verschwindet seine offene Vorschau und gilt als veraltet. */
export function expirePreview(shown: {
  id: { value?: string | undefined }
  preview: { value: unknown }
  stale: { value: boolean }
}) {
  return (changed: string): void => {
    if (changed !== shown.id.value || !shown.preview.value) return
    shown.preview.value = null
    shown.stale.value = true
  }
}

/** Die Antwort auf eine bestätigte Vorschau: Die Vorschau geht, Ergebnis oder Ablehnung bleiben stehen. */
export function showReply<T>(
  shown: { preview: { value: unknown }; outcome: { value: T | null }; problem: { value: ContextProblem | null } },
  reply: { value: T } | ContextProblem
): void {
  shown.preview.value = null
  shown.outcome.value = 'value' in reply ? reply.value : null
  shown.problem.value = 'value' in reply ? null : reply
}
