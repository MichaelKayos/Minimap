// Ticket 45: Die Bausteine sources, bug und handoff im App-Rahmen. Je Typ Vorschau, Ändern, Abbruch,
// Sessionwechsel und doppelte Bestätigung; Eingaben bleiben Text, nichts geht an Dritte (nur select und send).
import { flushPromises } from '@vue/test-utils'
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref, type PropType } from 'vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import NativeInteractionCard from '@src/renderer/src/components/interactions/NativeInteractionCard.vue'
import { chatBridgeKey } from '@src/renderer/src/composables/use-chat-bridge'
import type { ChatState } from '@src/renderer/src/sessions/composer-intent'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

/** Die Frage, wie der Hauptprozess sie für den Rahmen liefert. */
function itemOf(fixture: { example: { content: { type: string } } }): FrameItem {
  const content = fixture.example.content
  const shown = quickFrameOf(content)!
  return {
    interactionId: 'i1',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: QUICK_TYPE_NAMES.find((name) => name === content.type)!,
    ...(shown.question.text !== undefined && { title: shown.question.text }),
    question: shown.question,
    compose: shown.compose!
  }
}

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

/** Der Rahmen mit einem Hauptprozess, der die Werte je Feld merkt, wie `local-drafts.ts`. */
function mountFrame(item: FrameItem, api = createFakeApi()) {
  let values: ComposeValues = { ...item.values }
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return { ...item, values, shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, values } })
  }
  return { ...mounted, sync, values: () => values }
}

type Wrapper = ReturnType<typeof mountFrame>['wrapper']
const draft = (wrapper: Wrapper) => wrapper.get('[data-test="draft"]').text()
const field = (wrapper: Wrapper, id: string) => wrapper.get(`[data-field="${id}"] textarea, [data-field="${id}"] input`)
/** Was ein Feld zeigt: die gewählten IDs der Mehrfachauswahl oder den Text. */
function shownValue(wrapper: Wrapper, id: string): string | string[] {
  const boxes = wrapper.findAll<HTMLInputElement>(`[data-field="${id}"] input[type="checkbox"]`)
  if (boxes.length) return boxes.filter((box) => box.element.checked).map((box) => box.element.value)
  return (field(wrapper, id).element as HTMLInputElement).value
}
const declineButton = (wrapper: Wrapper) => wrapper.findAll('button').find((button) => button.text() === 'Ablehnen')!

const CASES = [
  {
    name: 'sources',
    fixture: sources,
    words: ['Quellen', 'pilot.csv', '0 von 3 gewählt'],
    preview: 'Quellen: pilot.csv · parse.ts',
    edit: async (wrapper: Wrapper) => wrapper.get('input[type="checkbox"][value="interview"]').setValue(true),
    edited: { leafId: 'sourceIds', value: ['pilot', 'parser', 'interview'] }
  },
  {
    name: 'bug',
    fixture: bug,
    words: ['Plattform', 'Schritte', 'Erwartet', 'Tatsächlich', 'Windows'],
    preview: 'Plattform: Windows',
    edit: async (wrapper: Wrapper) => field(wrapper, 'expected').setValue('Alle Zeilen\nohne Fehler'),
    edited: { leafId: 'expected', value: 'Alle Zeilen\nohne Fehler' }
  },
  {
    name: 'handoff',
    fixture: handoff,
    words: ['Ergebnis', 'Offen', 'Optional', 'Nächster Schritt', 'Verantwortlich'],
    preview: 'Verantwortlich: Mira',
    edit: async (wrapper: Wrapper) => field(wrapper, 'owner').setValue('Tom'),
    edited: { leafId: 'owner', value: 'Tom' }
  }
] as const

describe.each(CASES)('Baustein $name im App-Rahmen', ({ fixture, words, preview, edit, edited }) => {
  const base = itemOf(fixture)
  const filled: FrameItem = { ...base, values: fixture.answer }

  it('zeigt die Felder mit Wörtern aus dem Katalog, ohne Werte, und sperrt Senden', async () => {
    const { wrapper } = mountFrame(base)
    await flushPromises()
    expect(wrapper.find('[data-test="block-compose"]').exists()).toBe(true)
    for (const word of words) expect(wrapper.text()).toContain(word)
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(draft(wrapper)).toBe('Keine Auswahl')
    expect(wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
  })

  it('zeigt den Entwurf in der Vorschau und ändert ihn nur lokal, ohne zu senden', async () => {
    const { wrapper, api, sync } = mountFrame(filled)
    await flushPromises()
    expect(draft(wrapper)).toContain(preview)
    await edit(wrapper)
    await sync()
    expect(api.interactions.select).toHaveBeenLastCalledWith({ interactionId: 'i1', version: 1, ...edited })
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('bricht mit Ablehnen ab: Es geht keine Auswahl mit', async () => {
    const { wrapper, api } = mountFrame(filled)
    await flushPromises()
    await declineButton(wrapper).trigger('click')
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledTimes(1)
    const [input] = api.interactions.send.mock.lastCall!
    expect(input).toMatchObject({ action: 'decline', version: 1 })
    expect(input).not.toHaveProperty('values')
  })

  it('behält den Entwurf beim Wechsel der Session und zurück', async () => {
    const first = mountFrame(filled)
    await flushPromises()
    await edit(first.wrapper)
    await first.sync()
    const kept = first.values()
    first.wrapper.unmount()
    // Abbruch durch Verlassen: Nichts wurde gesendet.
    expect(first.api.interactions.send).not.toHaveBeenCalled()
    // Zurück: Der Hauptprozess liefert den gemerkten Entwurf, der Baustein zeigt ihn wieder.
    const again = mountFrame({ ...base, values: kept })
    await flushPromises()
    expect(kept).toEqual({ ...fixture.answer, [edited.leafId]: edited.value })
    expect(shownValue(again.wrapper, edited.leafId)).toEqual(edited.value)
    expect(again.api.interactions.send).not.toHaveBeenCalled()
  })

  it('sendet bei doppelter Bestätigung einmal, mit genau den Werten der Felder', async () => {
    const { wrapper, api } = mountFrame(filled)
    let finish: (() => void) | undefined
    api.answer(
      interactions.send,
      () =>
        new Promise((done) => {
          finish = () => done({ ...filled, sent: { kind: 'answer', values: fixture.answer, delivery: 'stored' } })
        })
    )
    await flushPromises()
    await wrapper.get('[data-test="send"]').trigger('click')
    await wrapper.get('[data-test="send"]').trigger('click')
    expect(api.interactions.send).toHaveBeenCalledTimes(1)
    expect(api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: fixture.answer })
    )
    finish?.()
    await flushPromises()
  })
})

describe('Baustein bug: Eingaben bleiben Text', () => {
  it('zeigt HTML und Befehle in Feld und Vorschau als Text und erzeugt kein Element', async () => {
    const { wrapper } = mountFrame({ ...itemOf(bug), values: bug.answer })
    await flushPromises()
    expect(wrapper.find('script').exists()).toBe(false)
    expect(draft(wrapper)).toContain('<script>alert(1)</script>')
    expect(draft(wrapper)).toContain('$(rm -rf ~)')
    expect(field(wrapper, 'steps').element).toHaveProperty('value', bug.answer.steps)
  })

  it('überschreibt ein Feld mit Fokus nicht mit einem älteren Stand des Hauptprozesses', async () => {
    const item = itemOf(bug)
    const { wrapper } = mountFrame(item)
    await flushPromises()
    const steps = field(wrapper, 'steps')
    ;(steps.element as HTMLTextAreaElement).focus()
    await steps.trigger('focus')
    await steps.setValue('1. Öffnen\n2. Imp')
    await wrapper.setProps({ item: { ...item, values: { steps: '1. Öffnen' } } })
    expect(steps.element).toHaveProperty('value', '1. Öffnen\n2. Imp')
    await steps.trigger('blur')
    await wrapper.setProps({ item: { ...item, values: { steps: '1. Öffnen\n2. Import' } } })
    expect(steps.element).toHaveProperty('value', '1. Öffnen\n2. Import')
  })
})

describe('Baustein bug in der Karte im nativen Chat', () => {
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

  it('zeigt dieselben Felder und setzt beim Tippen nur die lokale Auswahl', async () => {
    const item = itemOf(bug)
    const api = createFakeApi()
    api.answer(interactions.select, (input) => ({
      ...item,
      values: 'leafId' in input ? { [input.leafId]: input.value } : {}
    }))
    const { wrapper } = mountWithApp(InChat, { props: { item }, api })
    useInteractionsStore().items = [item]
    await flushPromises()
    for (const word of ['Plattform', 'Schritte', 'Erwartet', 'Tatsächlich']) expect(wrapper.text()).toContain(word)
    await wrapper.get('[data-field="actual"] textarea').setValue('0 Zeilen')
    await flushPromises()
    expect(api.interactions.select).toHaveBeenCalledWith({
      interactionId: 'i1',
      version: 1,
      leafId: 'actual',
      value: '0 Zeilen'
    })
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})
