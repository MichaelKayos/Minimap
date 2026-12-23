/**
 * Renderer-Teil des Design-Studios (erweiterungen/36): Seite und Liste laden erst beim Zeigen, der Zähler liest den
 * Store `studio`, das „+“ kommt aus den Daten; abgeschaltet sind Liste, Zähler, Folger, Dialoge und Hinweise weg,
 * ohne Neustart.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { designStudioRenderer } from '@src/renderer/src/plugins/design-studio'
import { studioRibbonCount } from '@src/renderer/src/plugins/design-studio/ribbon-count'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { pluginRibbonArea } from '@src/shared/ribbon-areas'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Renderer-Teil des Design-Studios (erweiterungen/36)', () => {
  it('Seite und Liste laden erst beim Zeigen; der Bereich hat Übersicht, Fokus und „+“', () => {
    expect(designStudioRenderer.pages.studio).toEqual({ load: expect.any(Function) })
    expect(designStudioRenderer.sidebarLists?.studio).toEqual({ load: expect.any(Function) })
    expect(designStudioRenderer.pageAside?.studio).toEqual({ load: expect.any(Function) })
    expect(pluginRibbonArea('studio')).toMatchObject({
      plugin: 'design-studio',
      page: 'studio',
      overview: true,
      focus: true,
      add: { title: expect.any(Function) }
    })
  })

  it('der Zähler: offene Rückmeldungen als Wort, sonst die Zahl der Prototypen', () => {
    expect(studioRibbonCount()).toEqual({ count: 0 })
    const studio = useStudioStore()
    const entry = { kind: 'unreadable', openNotes: 0 }
    studio.snapshot = { ...studio.snapshot, prototypes: [entry, entry] } as never
    expect(studioRibbonCount()).toEqual({ count: 2 })
    studio.snapshot = { ...studio.snapshot, prototypes: [{ ...entry, openNotes: 2 }] } as never
    expect(studioRibbonCount()).toEqual({ word: '2 offen' })
  })

  it('abgeschaltet fehlen Liste, Zähler, Folger, Dialoge, Hinweis am Ticket und rechte Seitenleiste, eingeschaltet sind sie zurück', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const own = () => ({
      list: slots.sidebarLists.some(([area]) => area === 'studio'),
      count: 'studio' in slots.counts,
      followers: slots.followers.some(([id]) => id === 'design-studio'),
      dialog: slots.dialogs.includes(designStudioRenderer.dialogs?.[0] as object),
      hint: slots.ticketHints.includes(designStudioRenderer.ticketHints?.[0] as object),
      aside: slots.pageAside('studio') !== undefined
    })
    const on = { list: true, count: true, followers: true, dialog: true, hint: true, aside: true }
    expect(own()).toEqual(on)
    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    expect(own()).toEqual({ list: false, count: false, followers: false, dialog: false, hint: false, aside: false })
    usePluginStates().setEnabled('design-studio', true)
    await nextTick()
    expect(own()).toEqual(on)
  })
})
