// Ticket 44, Q89: Entscheidungsmatrix (matrix) und Sammelreview (batch) als Bausteine im App-Rahmen ohne Gast.
// Gewichte ändern ordnet nur die berechnete Rangfolge neu und setzt keine Wahl; gewählt wird ausdrücklich, auch eine
// niedriger bewertete Alternative. Im Sammelreview wählt jeder Vorschlag über seine ID, unabhängig von der Anzeige.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref, type PropType } from 'vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import NativeInteractionCard from '@src/renderer/src/components/interactions/NativeInteractionCard.vue'
import { chatBridgeKey } from '@src/renderer/src/composables/use-chat-bridge'
import type { ChatState } from '@src/renderer/src/sessions/composer-intent'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function reviewItem(block: 'matrix' | 'batch', values?: ComposeValues): FrameItem {
  const frame = quickFrameOf(block === 'matrix' ? matrix.example.content : batch.example.content)!
  return {
    interactionId: `i-${block}`,
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block,
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}

function mountFrame(item: FrameItem) {
  const api = createFakeApi()
  let values: ComposeValues = { ...item.values }
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return { ...item, values, shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
  /** Wie die Übersicht: Der Rahmen bekommt die Frage mit dem Stand des Hauptprozesses. */
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, values } })
  }
  return { ...mounted, sync }
}

type Mounted = ReturnType<typeof mountFrame>
const lastSelect = (api: Mounted['api']) => api.interactions.select.mock.lastCall?.[0]
const sendDisabled = (wrapper: Mounted['wrapper']) =>
  wrapper.get('[data-test="send"]').attributes('disabled') !== undefined
const rankingRows = (wrapper: Mounted['wrapper']) =>
  wrapper.findAll('[data-test="matrix-ranking"] tbody th').map((cell) => cell.text())

describe('Baustein matrix im App-Rahmen', () => {
  it('zeigt Gewichte, die berechnete Rangfolge und die Wahl getrennt, ohne Vorauswahl', async () => {
    const { wrapper, api } = mountFrame(reviewItem('matrix'))
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Entscheidungsmatrix')
    expect(rankingRows(wrapper)).toEqual(['Pilot mit Testgruppe', 'Parser ersetzen', 'Sofortkorrektur'])
    expect(wrapper.get('[data-test="matrix-ranking"]').text()).toContain('3,89')
    expect(wrapper.get('[data-test="matrix-choice"]').text()).toContain('Platz 1 von 3 · 3,89')
    // Die Rangfolge ist nur Ansicht: keine wählbare Zeile, kein Beleg, kein Statuswort neben der Wahl.
    const ranking = wrapper.get('[data-test="matrix-ranking"]')
    expect(ranking.findAll('tbody button')).toHaveLength(0)
    expect(ranking.text()).not.toMatch(/Beleg|Ungeprüft|Keine Quelle/)
    await ranking.findAll('.segmented button')[1]!.trigger('click')
    expect(ranking.findAll('.bars button')).toHaveLength(0)
    expect(ranking.findAll('.bars .bar').map((bar) => bar.text())).toEqual([
      'Pilot mit Testgruppe3,89',
      'Parser ersetzen3,22',
      'Sofortkorrektur2,67'
    ])
    expect(wrapper.findAll('[data-test="matrix-choice"] input:checked')).toHaveLength(0)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(api.interactions.select).not.toHaveBeenCalled()
  })

  it('ein geändertes Gewicht ordnet die Rangfolge neu und setzt keine Wahl', async () => {
    const { wrapper, api, sync } = mountFrame(reviewItem('matrix'))
    await flushPromises()
    await wrapper.get('[data-criterion="effort"] input').setValue('5')
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'weights', value: ['5', '4', '3'] })
    expect(api.interactions.select).toHaveBeenCalledTimes(1)
    expect(rankingRows(wrapper)).toEqual(['Pilot mit Testgruppe', 'Sofortkorrektur', 'Parser ersetzen'])
    expect(wrapper.get('[data-criterion="effort"] output').text()).toBe('5 statt 2')
    expect(wrapper.findAll('[data-test="matrix-choice"] input:checked')).toHaveLength(0)
    expect(sendDisabled(wrapper)).toBe(true)
  })

  it('der Nutzer wählt ausdrücklich eine niedriger bewertete Alternative; die Vorschau zeigt seine Wahl', async () => {
    const { wrapper, api, sync } = mountFrame(reviewItem('matrix'))
    await flushPromises()
    await wrapper.get('[data-test="matrix-choice"] input[value="patch"]').setValue(true)
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'variantId', value: 'patch' })
    expect(rankingRows(wrapper)[0]).toBe('Pilot mit Testgruppe')
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Meine Wahl: Sofortkorrektur')
    expect(sendDisabled(wrapper)).toBe(false)
    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: { variantId: 'patch' } })
    )
  })

  it('ohne positives Gewicht nennt die Rangfolge ihren Zustand als Wort und sperrt das Senden', async () => {
    const { wrapper } = mountFrame(reviewItem('matrix', { weights: ['0', '0', '0'], variantId: 'pilot' }))
    await flushPromises()
    expect(wrapper.get('[data-test="matrix-unranked"]').text()).toBe('Ohne Rangfolge')
    expect(sendDisabled(wrapper)).toBe(true)
  })
})

describe('Baustein batch im App-Rahmen', () => {
  it('ordnet jeden Vorschlag über seine ID ein, auch bei geänderter Anzeige-Reihenfolge', async () => {
    const { wrapper, api, sync } = mountFrame(reviewItem('batch'))
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Sammelreview')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.get('[data-test="batch-progress"]').text()).toBe('0 von 3 eingeordnet')
    await wrapper.get('[data-entry="empty"] input[value="accept"]').setValue(true)
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'decisions', value: ['accept', 'open', 'open'] })
    await wrapper.get('[data-order="open-first"]').trigger('click')
    expect(wrapper.findAll('[data-entry]').map((row) => row.attributes('data-entry'))).toEqual([
      'dates',
      'export',
      'empty'
    ])
    await wrapper.get('[data-entry="export"] input[value="reject"]').setValue(true)
    await sync()
    expect(lastSelect(api)).toMatchObject({ leafId: 'decisions', value: ['accept', 'open', 'reject'] })
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-entry="dates"] input[value="defer"]').setValue(true)
    await sync()
    expect(sendDisabled(wrapper)).toBe(false)
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Übernehmen 1 · Zurückstellen 1 · Verwerfen 1')
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})

describe('Baustein matrix in der Karte im nativen Chat', () => {
  /** Die Karte in einem freien Chat derselben Session, wie im Verlauf. */
  const InChat = defineComponent({
    props: { item: { type: Object as PropType<FrameItem>, required: true } },
    setup(props) {
      provide(chatBridgeKey, {
        sessionId: sid('s1'),
        state: ref<ChatState>('free'),
        begin: () => {},
        sendText: async () => true
      })
      return () => h(NativeInteractionCard, { item: props.item, kind: 'decision' })
    }
  })

  it('zeigt Gewichte, Rangfolge und Wahl und setzt bei der Wahl nur die lokale Auswahl', async () => {
    const item = reviewItem('matrix')
    const api = createFakeApi()
    api.answer(interactions.select, (input) => ({
      ...item,
      values: 'leafId' in input ? { [input.leafId]: input.value } : {}
    }))
    const { wrapper } = mountWithApp(InChat, { props: { item }, api })
    useInteractionsStore().items = [item]
    await flushPromises()
    for (const word of ['Gewichte', 'Berechnete Rangfolge', 'Meine Wahl']) expect(wrapper.text()).toContain(word)
    await wrapper.get('[data-test="matrix-choice"] input[value="rewrite"]').setValue(true)
    await flushPromises()
    expect(api.interactions.select).toHaveBeenCalledWith({
      interactionId: 'i-matrix',
      version: 1,
      leafId: 'variantId',
      value: 'rewrite'
    })
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})
