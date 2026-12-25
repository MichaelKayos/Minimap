import { shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { useEnvironmentStore } from '../stores/environment'
import { useViewStore } from '../stores/view'
import { usePluginStates } from './use-plugin-states'
import { pluginPageRuns } from '../frame/pages'
import { useWorkContextsStore } from '../stores/work-contexts'
import { useWorkContextEventsStore } from '../stores/work-context-events'
import { usePullRequestsStore } from '../stores/pull-requests'

type Page = 'gitControlCenter' | 'githubControlCenter' | 'harnessDetails'
type Landing = 'session' | 'search' | 'file'
interface Target {
  landing: Landing
  page: Page
  id: string
  folder: string | undefined
}
const useTargets = defineStore('investigation-targets', () => {
  const pending = shallowRef<Target>()
  return { pending }
})
/** Einmaliger Sprung im selben Fenster. Nur IDs, keine Texte oder Anmeldedaten. */
export function useInvestigation() {
  const view = useViewStore()
  const environment = useEnvironmentStore()
  const { running } = usePluginStates()
  const targets = useTargets()
  const available = (page: Page) => pluginPageRuns(page, running.value)
  async function open(page: Page, id: string, landing: Landing = 'session') {
    const folder = environment.environment?.path
    if (!available(page) || (view.page !== page && !(await view.navigatePluginPage(page)))) return
    if (folder === environment.environment?.path) targets.pending = { page, id, folder, landing }
  }
  function receive(page: Page, ready: () => boolean, show: (id: string, landing: Landing) => void) {
    watch(
      [() => targets.pending, ready],
      ([target, ok]) => {
        if (!target || target.page !== page || !ok) return
        targets.pending = undefined
        if (target.folder === environment.environment?.path) show(target.id, target.landing)
      },
      { immediate: true, flush: 'post' }
    )
  }
  return { open, receive, available }
}
/** Lokale Belege nur auf Anforderung lesen. Kein GitHub-Abgleich. */
export function useEvidence() {
  const contexts = useWorkContextsStore()
  const events = useWorkContextEventsStore()
  const requests = usePullRequestsStore()
  const { running } = usePluginStates()
  async function load(active: () => boolean) {
    if (running.value.has('pull-requests') && !requests.snapshot && !requests.loading) await requests.load()
    const list = contexts.loaded ? contexts.contexts : await contexts.load()
    let partial = !list
    for (const ctx of list ?? []) {
      if (!active()) break
      if (!events.facts[ctx.id]) await events.load(ctx.id)
      if (!events.facts[ctx.id]) partial = true
    }
    return partial
  }
  return { load, contexts, events, requests }
}
