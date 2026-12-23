import { onScopeDispose } from 'vue'
import { openRequests } from '../pull-requests/page'
import { usePluginStates } from './use-plugin-states'
import { useSidebarActions } from './use-sidebar-actions'
import { usePullRequestsStore } from '../stores/pull-requests'
import { usePrDraftsStore } from '../stores/pr-drafts'
import { usePrMessages } from './use-pr-messages'
import type { MenuItem } from '../menus/menu-items'
import type { NewLink } from '../../../shared/work-contexts/links'

interface Seed {
  title: string
  prompt: string
  tickets?: string[]
  links?: NewLink[]
}

/** Bereitet nur einen Entwurf vor. Erst Senden legt Arbeitsstand, Arbeitskopie und Session an. */
export function usePrEntry() {
  const { running } = usePluginStates()
  const actions = useSidebarActions()
  const messages = usePrMessages()
  const store = usePullRequestsStore()
  const drafts = usePrDraftsStore()
  function available() {
    return running.value.has('pull-requests')
  }
  async function begin(seed?: Seed) {
    if (!available() || !(await openRequests(actions))) return
    const draft = drafts.get('new:')
    if (seed && !draft.busy && !draft.context) {
      draft.prompt = [draft.prompt, seed.prompt].filter(Boolean).join('\n\n')
      if (!draft.title) draft.title = seed.title.slice(0, 200)
      draft.tickets = [...new Set([draft.tickets, ...(seed.tickets ?? [])].filter(Boolean))].join(', ')
      draft.links = [...draft.links, ...(seed.links ?? [])].filter(
        (link, i, all) => all.findIndex((other) => other.ref === link.ref && other.kind === link.kind) === i
      )
    }
    store.showList('')
    store.creating = true
  }
  function withEntry(items: MenuItem[], seed: () => Seed) {
    if (available())
      items.splice(2, 0, {
        id: 'new-pr-work-context',
        label: messages.value.pullRequests.newWorkContext,
        run: () => void begin(seed())
      })
    return items
  }
  return { available, begin, withEntry }
}

// Die Erweiterung liefert die Befehlsbindung. Die Lebensdauer gehört dem
// Bereich, in dem der Rahmen die aktiven Beiträge startet.
export function usePrEntryFollower(subscribe: (begin: () => void) => () => void) {
  const entry = usePrEntry()
  return [
    {
      follow() {
        onScopeDispose(subscribe(() => void entry.begin()))
      }
    }
  ]
}
