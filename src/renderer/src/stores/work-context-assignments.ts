import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { Assignment } from '../../../shared/work-contexts/assignments'
import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import { pathPlatformFor } from '../../../shared/path-containment'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { assignedAt, assignedTo } from '../work-contexts/checkouts'

type Problem = Exclude<WorkContextAccess<never>, { value: never }>

/**
 * Zuordnungen von Arbeitsständen und Arbeitskopien (M15, Ticket 75): ein Index für beide
 * Richtungen, im Editor die Arbeitskopien eines Stands, in der Worktree-Ansicht ihre Stände.
 * Zuordnen und Aufheben ändern nur den Bestand, nie Arbeitsordner, Branch oder Sessions.
 */
export const useWorkContextAssignmentsStore = defineStore('work-context-assignments', () => {
  const platform = pathPlatformFor(api.host.id)
  const rows = shallowRef<Assignment[]>([])
  /** Warum das letzte Zuordnen oder Aufheben scheiterte, als Grund. */
  const problem = shallowRef<Problem | null>(null)
  /** Eine abgelehnte oder fehlende Antwort gilt als nicht gesichert. */
  const safe = async <T>(reply: Promise<T>): Promise<T | { reason: 'storage' }> =>
    (await reply.catch(() => undefined)) ?? { reason: 'storage' }

  /** Ohne lesbaren Bestand bleibt die Liste leer; Stände und Worktrees bleiben voll nutzbar. */
  async function load() {
    const reply = await safe(api.workContexts.assignments())
    rows.value = 'value' in reply ? reply.value : []
    return rows.value
  }
  async function settle(reply: Promise<WorkContextAccess<true>>) {
    const done = await safe(reply)
    problem.value = 'value' in done ? null : done
    if ('value' in done) await load()
    return 'value' in done
  }
  const assign = (id: string, path: string) => settle(api.workContexts.assign({ id, path }))
  const unassign = (id: string, checkoutId: string) => settle(api.workContexts.unassign({ id, checkoutId }))

  const at = (path: string) => assignedAt(rows.value, path, platform)
  const of = (contextId: string) => assignedTo(rows.value, contextId)

  /** Ein endgültig gelöschter Stand verschwindet sofort samt Namen, vor jedem Neulesen (Ticket 72). */
  function forget(contextId: string) {
    rows.value = rows.value.filter((row) => row.contextId !== contextId)
    void load()
  }

  /** Andere Fenster, Titel, Zustand, Wiederverknüpfung und Löschen ändern, was hier steht. */
  const follow = followOnce(() => [
    api.workContextDeletion.onDeleted(({ id }) => forget(id)),
    api.workContexts.onAssignmentsChanged(() => void load()),
    api.workContexts.onLifecycleChanged(() => void load()),
    api.workContexts.onChanged(() => void load()),
    api.workContexts.onRelinked(() => void load())
  ])

  return { rows, problem, load, assign, unassign, at, of, follow }
})
