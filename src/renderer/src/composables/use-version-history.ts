/**
 * Die Versionshistorie einer Frage im App-Rahmen (agent-driven-interactions/17, Q34): Liste der Fassungen, Vergleich
 * einer früheren mit der gezeigten und „Als neuen Stand öffnen“. Gelesen wird erst beim Öffnen; nach einer
 * Wiederherstellung liest die Frage über `interactions.changed` ihre neue Fassung, und die Liste lädt neu.
 */
import { ref, shallowRef } from 'vue'
import type { DiffView } from '../../../shared/git/diff-lines'
import type { FrameItem } from '../../../shared/interactions/frame'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useInteractionsStore } from '../stores/interactions'

type Entries = Extract<Awaited<ReturnType<typeof api.interactions.versions>>, unknown[]>
type VersionProblem = 'conflict' | 'closed' | 'unsupported' | 'other'

const problemOf = (reason: string): VersionProblem =>
  reason === 'conflict' || reason === 'closed' || reason === 'unsupported' ? reason : 'other'

export function useVersionHistory(item: () => FrameItem) {
  const store = useInteractionsStore()
  const entries = shallowRef<Entries>()
  const loading = ref(false)
  /** Die Fassung im Vergleich mit ihrem Diff zur gezeigten. */
  const compared = shallowRef<{ version: number; diff: DiffView }>()
  const problem = ref<VersionProblem>()
  /** Die Fassung, als die zuletzt wiederhergestellt wurde. */
  const restored = ref<number>()

  async function load(): Promise<void> {
    loading.value = true
    try {
      const result = await api.interactions.versions({ interactionId: item().interactionId })
      entries.value = 'reason' in result ? [] : result
    } catch (error) {
      reportError('Versionshistorie: Liste', error)
      entries.value = []
    } finally {
      loading.value = false
    }
  }

  async function compare(version: number): Promise<void> {
    problem.value = undefined
    try {
      const result = await api.interactions.compareVersion({ interactionId: item().interactionId, version })
      if ('reason' in result) problem.value = problemOf(result.reason)
      else compared.value = { version, diff: result.diff }
    } catch (error) {
      reportError('Versionshistorie: Vergleich', error)
      problem.value = 'other'
    }
  }

  async function restore(version: number): Promise<void> {
    problem.value = undefined
    try {
      const result = await store.restoreVersion(item(), version)
      if ('reason' in result) {
        problem.value = problemOf(result.reason)
        return
      }
      restored.value = result.version
      compared.value = undefined
      await load()
    } catch (error) {
      reportError('Versionshistorie: Wiederherstellung', error)
      problem.value = 'other'
    }
  }

  return { entries, loading, compared, problem, restored, load, compare, restore }
}
