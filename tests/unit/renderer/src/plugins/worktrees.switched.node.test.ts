/**
 * Die Beiträge der Worktrees folgen dem Schalter der Liste (erweiterungen/08); aus `switched-slots.node.test.ts`
 * hierher gezogen, damit der Kern ohne die Worktrees übersetzt (Probe „Entfernen“, erweiterungen/22).
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Worktrees mit dem Schalter der Liste (erweiterungen/08, nur die Verwaltung)', () => {
  // Liste und Zahl stehen seit M15, 74 als Gruppe unter Arbeitsstände, nicht mehr bei der Erweiterung.
  it('abgeschaltet sind Suche, Rückfragen, Hinweise am Ticket und Ansicht weg, ohne Neustart', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const filled = () => ({
      sources: slots.searchSources.length,
      dialogs: slots.dialogs.length,
      hints: slots.ticketHints.length,
      // Die Ansicht kommt über die Fähigkeit `worktree-view` (erweiterungen/26).
      view: useCapabilitiesStore().get('worktree-view') !== undefined
    })
    // Ein Hinweis am Ticket und die Dialoge kommen vom Studio („Im Studio öffnen“, erweiterungen/36), ein Hinweis und
    // ein Dialog von den Interaktionsseiten (Entscheidungen am Ticket, „Zur Entscheidung stellen“, Tickets 19 und 20),
    // ein Dialog von der Canvas („Neues Whiteboard“).
    const on = { sources: 2, dialogs: 4, hints: 3, view: true }
    expect(filled()).toEqual(on)

    usePluginStates().setEnabled('worktrees', false)
    await nextTick()
    expect(filled()).toEqual({ sources: 1, dialogs: 3, hints: 2, view: false })

    usePluginStates().setEnabled('worktrees', true)
    await nextTick()
    expect(filled()).toEqual(on)
  })
})
