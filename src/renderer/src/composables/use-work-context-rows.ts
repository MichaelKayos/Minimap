import { computed, ref, watch } from 'vue'
import { useViewStore } from '../stores/view'
import { useWorkContextsStore } from '../stores/work-contexts'
import { useWorkContextLifecycleStore } from '../stores/work-context-lifecycle'
import { formatWhen } from '../util/format'
import { plainFacts, workContextRows, type StateFilter } from '../work-contexts/list'
import { useMessages } from './use-i18n'

/**
 * Die Zeilen der Arbeitsstände mit Suche und Zustandsfilter (M15, Ticket 53), für die
 * Seitenleiste und die Übersicht im Hauptbereich. Der offene Stand ist der im Editor. Mit
 * `archive` zeigen und durchsuchen die Zeilen nur das Archiv (Ticket 57), sonst nie.
 */
export function useWorkContextRows() {
  const contexts = useWorkContextsStore()
  const lifecycle = useWorkContextLifecycleStore()
  const view = useViewStore()
  const archive = ref(false)
  const source = computed(() => (archive.value ? lifecycle.archived : contexts.contexts))
  watch(archive, (shown) => {
    if (shown) void lifecycle.loadArchive()
  })
  const t = useMessages()
  const query = ref('')
  const state = ref<StateFilter>('all')
  const current = computed(() => (view.view.kind === 'workContext' ? view.view.id : undefined))
  const rows = computed(() => {
    const texts = t.value.workContexts
    const filter = { query: query.value, state: archive.value ? ('all' as const) : state.value }
    return workContextRows(source.value, filter, plainFacts(current.value), {
      states: texts.states,
      damaged: texts.damaged,
      links: texts.links,
      noLinks: texts.noLinks,
      changed: texts.changed,
      when: formatWhen
    })
  })
  const total = computed(() => source.value.length)
  return { query, state, archive, rows, total }
}
