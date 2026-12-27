import { computed, shallowRef, watch } from 'vue'
import { projectLabels } from '../../../shared/pr-labels'
import { githubOf } from '../../../shared/pr-platform'
import { filterFields } from '../../../shared/workflows/trigger-events'
import type { ProjectChoices } from '../workflows/event-names'
import { api } from '../app/api'
import { useEnvironmentStore } from '../stores/environment'
import { usePullRequestsStore } from '../stores/pull-requests'
import { useWorkflowStateStore } from '../stores/workflow-state'

/**
 * Die Werte, die das Projekt für den Filter eines Ereignisses kennt (workflows/75): die Spalten des Boards und die Labels
 * seiner Pull Requests und seiner Datei `.minimap/pr-labels.json` (workflows/76). Die Labels liest es erst, wenn das
 * Ereignis nach einem filtert oder `labels` sie braucht (workflows/73).
 */
export function useProjectChoices(event: () => string, labels: () => boolean = () => false) {
  const board = useWorkflowStateStore()
  const requests = usePullRequestsStore()
  const environment = useEnvironmentStore()
  const defined = shallowRef<readonly string[]>([])
  /** Ohne Datei oder mit einer ungültigen gibt es keine weiteren Labels. */
  async function readLabels() {
    const root = (await environment.load())?.path
    if (!root) return
    const read = await api.extensionApi.readFile({ environment: root, entry: '.minimap/pr-labels.json' })
    defined.value = 'text' in read ? projectLabels(read.text) : []
  }
  watch(
    () => labels() || filterFields(event()).some(({ project }) => project === 'labels'),
    (needed) => {
      if (!needed) return
      if (!requests.snapshot && !requests.loading) void requests.load()
      void readLabels().catch(() => (defined.value = []))
    },
    { immediate: true }
  )
  return computed((): ProjectChoices => {
    const labels = new Set([...defined.value, ...requests.items.flatMap((item) => githubOf(item)?.labels ?? [])])
    return {
      columns: (board.config?.columns ?? []).map(({ id, title }) => ({ value: id, label: title })),
      labels: [...labels].sort((a, b) => a.localeCompare(b)).map((value) => ({ value, label: value }))
    }
  })
}
