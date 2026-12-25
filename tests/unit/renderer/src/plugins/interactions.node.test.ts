import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { pluginPages, providePluginSlots, rendererPlugins } from '@src/renderer/src/plugins'
import { interactionsRenderer } from '@src/renderer/src/plugins/interactions'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Renderer-Teil der Interaktionsseiten', () => {
  it('steht in der Liste, die Seite „Entscheidungen“ lädt erst beim Öffnen', () => {
    expect(rendererPlugins.interactions).toBe(interactionsRenderer)
    const page = pluginPages.find(([kind]) => kind === 'decisions')?.[1]
    expect(page).toBe(interactionsRenderer.pages.decisions)
    expect(page && 'load' in page).toBe(true)
  })

  it('trägt ihren Store, den Knopf über dem Raster und „Nächste Entscheidung“ bei (Ticket 07)', () => {
    expect(interactionsRenderer.followers).toBeTypeOf('function')
    expect(interactionsRenderer.overviewButtons).toHaveLength(1)
    // „Nächste Entscheidung“ folgt ihrem Befehl als Teil von `followers` (`decisionEntryFollowers`).
    expect(interactionsRenderer).not.toHaveProperty('commands')
  })

  it('bietet Terminal-Sessions den Eintrag im Sessionkopf und das Öffnen ihrer Verweise (Ticket 34)', () => {
    expect(interactionsRenderer.terminalSession?.header).toBeTypeOf('object')
    expect(interactionsRenderer.terminalSession?.openLink).toBeTypeOf('function')
  })
})

describe('Interaktionsseiten mit dem Schalter der Liste', () => {
  it('abgeschaltet folgt ihr Store nicht mehr und „Entscheidungen“ steht nicht über dem Raster, ohne Neustart', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const filled = () => ({
      follows: slots.followers.some(([id]) => id === 'interactions'),
      buttons: slots.overviewButtons.filter((button) => interactionsRenderer.overviewButtons?.includes(button)).length
    })
    expect(filled()).toEqual({ follows: true, buttons: 1 })

    usePluginStates().setEnabled('interactions', false)
    await nextTick()
    expect(filled()).toEqual({ follows: false, buttons: 0 })

    usePluginStates().setEnabled('interactions', true)
    await nextTick()
    expect(filled()).toEqual({ follows: true, buttons: 1 })
  })
})

describe('Interaktionsseiten mit dem Schalter der Liste (agent-driven-interactions/19)', () => {
  it('abgeschaltet sind die Entscheidungen an Ticket und Feature weg, eingeschaltet wieder da', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const own = (list: readonly object[], mine: readonly object[] | undefined) =>
      list.filter((hint) => mine?.includes(hint)).length
    const filled = () => ({
      ticket: own(slots.ticketHints, interactionsRenderer.ticketHints),
      feature: own(slots.featureHints, interactionsRenderer.featureHints)
    })
    usePluginStates().setEnabled('interactions', true)
    await nextTick()
    expect(filled()).toEqual({ ticket: 1, feature: 1 })
    usePluginStates().setEnabled('interactions', false)
    await nextTick()
    expect(filled()).toEqual({ ticket: 0, feature: 0 })
  })
})
