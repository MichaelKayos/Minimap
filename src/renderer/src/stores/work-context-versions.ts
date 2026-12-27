import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { HistoryItem } from '../../../shared/work-contexts/entries'
import type { Comparison, Milestone, RestoreSelection } from '../../../shared/work-contexts/history'
import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import { operationOf } from '../work-contexts/store-parts'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useWorkContextsStore } from './work-contexts'

type Problem = Exclude<WorkContextAccess<never>, { value: never }>

/** Ausgang offen: Die Wiederherstellung kann geschrieben sein, die Antwort fehlt. Dann mit derselben ID. */
const UNCERTAIN: readonly string[] = ['storage', 'busy']

interface Versions {
  history: HistoryItem[]
  milestones: Milestone[]
}

/** Ein Vergleich; `base` ist die Revision des Stands, die der Nutzer dabei vor sich hatte. */
interface Compared {
  id: string
  base: number
  comparison: Comparison
}

/**
 * Versionen eines Arbeitsstands (M15, Ticket 56): Historie mit Meilensteinen, ein Vergleich zweier
 * Fassungen und die Wiederherstellung. Wiederhergestellt wird auf der Revision, die der Vergleich
 * zeigte, mit Vorgangs-ID über den Bestand: Was ein anderer seither änderte, wird zum Konflikt.
 * Ein offener Ausgang wird mit derselben Vorgangs-ID wiederholt.
 */
export const useWorkContextVersionsStore = defineStore('work-context-versions', () => {
  const contexts = useWorkContextsStore()
  const versions = shallowRef<Record<string, Versions>>({})
  const compared = shallowRef<Compared | null>(null)
  const problem = ref<Problem | null>(null)
  /** Die Revision, die die letzte Wiederherstellung anlegte. */
  const restored = ref<{ id: string; revision: number } | null>(null)
  const restoring = ref(false)
  const operations = new Map<string, string>()

  async function settle<T>(reply: Promise<WorkContextAccess<T>>): Promise<T | undefined> {
    const answer = await reply.catch(() => ({ reason: 'storage' as const }))
    if ('reason' in answer) {
      problem.value = answer
      return undefined
    }
    problem.value = null
    return answer.value
  }
  function keep(id: string, part: Partial<Versions>) {
    const known = versions.value[id] ?? { history: [], milestones: [] }
    versions.value = { ...versions.value, [id]: { ...known, ...part } }
  }

  async function loadHistory(id: string): Promise<void> {
    const history = await settle(api.workContexts.history({ id }))
    if (history) keep(id, { history })
  }
  async function loadMilestones(id: string): Promise<void> {
    const milestones = await settle(api.workContexts.milestones({ id }))
    if (milestones) keep(id, { milestones })
  }
  async function load(id: string): Promise<void> {
    await Promise.all([loadHistory(id), loadMilestones(id)])
  }

  /** Benennt eine Revision; `true`, wenn der Name gesichert ist. */
  async function mark(id: string, revision: number, name: string): Promise<boolean> {
    const milestones = await settle(api.workContexts.mark({ id, revision, name }))
    if (milestones) keep(id, { milestones })
    return !!milestones
  }

  async function compare(id: string, from: number, to: number): Promise<boolean> {
    const base = contexts.current?.id === id ? contexts.current.revision : to
    const comparison = await settle(api.workContexts.compare({ id, from, to }))
    if (comparison) compared.value = { id, base, comparison }
    return !!comparison
  }
  function close(): void {
    compared.value = null
  }

  /** Stellt die Auswahl aus `from` auf der verglichenen Revision her und vergleicht danach neu. */
  async function restore(id: string, base: number, from: number, selection: RestoreSelection): Promise<boolean> {
    if (restoring.value) return false
    const key = JSON.stringify([id, base, from, selection])
    restoring.value = true
    const reply = await api.workContexts
      .restore({ id, operationId: operationOf(operations, key), base, from, selection })
      .catch(() => ({ reason: 'storage' as const }))
    restoring.value = false
    if (!('reason' in reply) || !UNCERTAIN.includes(reply.reason)) operations.delete(key)
    const context = contexts.show(contexts.settle(reply))
    if (!context) {
      problem.value = 'reason' in reply ? reply : null
      return false
    }
    restored.value = { id, revision: context.revision }
    await Promise.all([loadHistory(id), compare(id, from, context.revision)])
    return true
  }

  /** Eine neue Revision oder neue Meilensteine aus einem anderen Fenster: nur Geladenes neu lesen. */
  const follow = followOnce(() => [
    api.workContexts.onChanged(({ id }) => {
      if (versions.value[id]) void loadHistory(id)
    }),
    api.workContexts.onMilestonesChanged(({ id }) => {
      if (versions.value[id]) void loadMilestones(id)
    })
  ])

  return { versions, compared, problem, restored, restoring, load, mark, compare, close, restore, follow }
})
