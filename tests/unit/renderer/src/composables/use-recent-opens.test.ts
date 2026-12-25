import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { recentChatsFollower } from '@src/renderer/src/composables/use-inbox-frame'
import { recentOpensFollower } from '@src/renderer/src/composables/use-recent-opens'
import { useEnvironmentSearchSources } from '@src/renderer/src/composables/use-environment-search-sources'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useRecentItemsStore } from '@src/renderer/src/stores/recent-items'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, session, snapshot, ticket } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'

function follow() {
  setActivePinia(createPinia())
  recentOpensFollower().follow()
  const noted = () => fakeApi().recent.note.mock.calls.map(([opened]) => opened)
  return { noted, recent: useRecentItemsStore() }
}

describe('recentOpensFollower (suche/05, Q24)', () => {
  it('zählt das Öffnen von Sessions, auch daneben, in einem Feld und im Vollbild', () => {
    const { noted } = follow()
    const sessionPanes = useSessionPanesStore()
    void sessionPanes.openSession(session({ id: 's1' }))
    sessionPanes.openSessionBeside(sid('s2'))
    sessionPanes.openSessionInto('p1', sid('s3'))
    sessionPanes.openSessionAt({ pane: 'p1', edge: 'right' }, sid('s4'))
    void sessionPanes.switchSession(session({ id: 's5' }))
    expect(noted()).toEqual(['s1', 's2', 's3', 's4', 's5'].map((id) => ({ kind: 'session', id })))
  })

  it('zählt Datei, Ticket und Feature; ein Ticket öffnet sein Board, ohne dass das Feature zählt', () => {
    const { noted, recent } = follow()
    const path = '.scratch/alpha/issues/01-ticket.md'
    useWorkflowStateStore().snapshot = snapshot({ tickets: [ticket({ path, feature: 'alpha' })] })
    void useViewOpenStore().showFile('docs/plan.md')
    useWorkflowNavigationStore().openTicket(path)
    useWorkflowNavigationStore().showBoard('alpha')
    expect(noted()).toEqual([
      { kind: 'file', id: 'docs/plan.md' },
      { kind: 'ticket', id: path },
      { kind: 'feature', id: 'alpha' }
    ])
    expect(recent.items.map(({ kind }) => kind)).toEqual(['feature', 'ticket', 'file'])
  })

  it('Zurück und Navigieren ohne ausdrückliches Öffnen zählen nicht', async () => {
    const { noted } = follow()
    void useSessionPanesStore().back()
    await useViewStore().navigate({ type: 'grid' })
    expect(noted()).toEqual([])
  })

  it('zählt einen Chat erst, wenn „Chat öffnen“ die Inbox zeigt (suche/03)', async () => {
    const { noted } = follow()
    // Den Chat merkt die Inbox selbst, seit sie eine Kern-Erweiterung ist (erweiterungen/08).
    recentChatsFollower().follow()
    const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    await useInboxChatOpenStore().openChat('c1')
    await useInboxChatOpenStore().openChat('c2', 'm1')
    expect(navigate).toHaveBeenCalledTimes(2)
    expect(noted()).toEqual([{ kind: 'chat', id: 'c2' }])
  })

  it('Treffer der Suche zählen mit den IDs von „Zuletzt verwendet“: Ticket als Pfad, Feature als Ordnername (suche/03)', () => {
    const { noted } = follow()
    const path = '.scratch/alpha/issues/01-ticket.md'
    useWorkflowStateStore().snapshot = snapshot({
      features: [feature({ id: 'alpha', title: 'Alpha' })],
      tickets: [ticket({ path, feature: 'alpha', title: 'Eins' })]
    })
    const tickets = useEnvironmentSearchSources().find(({ id }) => id === 'tickets')!
    const hits = tickets.search('', new AbortController().signal) as SearchHit[]
    for (const hit of hits) tickets.open(hit, 'here')
    expect(noted()).toEqual([
      { kind: 'feature', id: 'alpha' },
      { kind: 'ticket', id: path }
    ])
  })
})
