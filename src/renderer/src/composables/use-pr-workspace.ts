import { computed, onMounted, watch } from 'vue'
import { usePullRequestsStore } from '../stores/pull-requests'
import { useWorkContextsStore } from '../stores/work-contexts'

/** Liste, Entwurf und Auswahl haben in PR-Seite und GitHub-Kontrollzentrum denselben Lebenszyklus. */
export function usePrWorkspace() {
  const store = usePullRequestsStore()
  const contexts = useWorkContextsStore()
  const listing = computed(() => !store.id && !store.creating)
  async function refresh() {
    const selected = store.id
    await store.load()
    if (selected === store.id && store.selected && !store.creating) void store.inspect()
  }
  onMounted(() => {
    if (!contexts.loaded) void contexts.load()
    void refresh()
  })
  watch(
    () => store.id,
    () => {
      if (store.id && !store.creating) void store.inspect()
    }
  )
  async function created(id: string) {
    await store.load()
    store.open(id)
  }
  const listScroll = computed({
    get: () => store.scroll,
    set: (position: number) => {
      store.scroll = position
    }
  })
  return { store, listing, refresh, created, listScroll }
}
