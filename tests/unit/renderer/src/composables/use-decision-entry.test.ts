// Ticket 07: „Nächste Entscheidung“ öffnet reihum die nächste ausstehende Entscheidung, nicht beim Schreiben und nicht
// während einer Komposition. Eine neue Entscheidung öffnet die Seite nie von selbst, auch nicht für die aktive
// Terminal-Session (Q97, Pro-Modus): nur der Zähler ändert sich.
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, effectScope, h } from 'vue'
import { decisionEntryFollowers, useDecisionEntry } from '@src/renderer/src/composables/use-decision-entry'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { openView } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const question = {
  id: 'q',
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' }
  ]
}
const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question,
  ...parts
})

let next: () => void = () => {}
const Harness = defineComponent({
  setup() {
    next = useDecisionEntry().next
    return () =>
      h('div', [
        h('button', { id: 'knopf' }, 'Knopf'),
        h('textarea', { id: 'feld' }),
        h('textarea', { class: 'xterm-helper-textarea', id: 'terminal' })
      ])
  }
})

async function setup(initial: FrameItem[]) {
  let items = initial
  const api = createFakeApi()
  api.answer(interactions.items, () => items)
  const mounted = mountWithApp(Harness, { api, attach: true })
  const store = useInteractionsStore()
  store.follow()
  await flushPromises()
  const arrive = async (more: FrameItem[]) => {
    items = more
    api.emitEvent('interactions.changed', {})
    await flushPromises()
    await new Promise((done) => setTimeout(done, 0))
  }
  return { ...mounted, store, view: useViewStore(), arrive }
}

const showSession = async (id: string) =>
  useViewStore().navigate({ type: 'restore', view: openView({ kind: 'session', id: sid(id), reading: false }) })

afterEach(() => document.body.replaceChildren())

describe('Gehe zu → Nächste Entscheidung', () => {
  it('öffnet die nächste ausstehende Entscheidung und geht reihum weiter', async () => {
    const { store, view } = await setup([item('i1'), item('i2', { purpose: 'quiz' }), item('i3')])
    next()
    await flushPromises()
    expect(view.page).toBe('decisions')
    expect(store.chosen).toBe('i1')
    next()
    expect(store.chosen).toBe('i3')
    next()
    expect(store.chosen).toBe('i1')
  })

  it('bleibt bei einer Texteingabe, im Terminal und während einer Komposition inaktiv', async () => {
    const { store, view, wrapper } = await setup([item('i1')])
    const field = wrapper.get('#feld').element as HTMLTextAreaElement
    field.value = 'Hallo'
    field.focus()
    next()
    expect(store.chosen).toBeUndefined()
    ;(wrapper.get('#terminal').element as HTMLTextAreaElement).focus()
    next()
    expect(store.chosen).toBeUndefined()
    ;(wrapper.get('#knopf').element as HTMLButtonElement).focus()
    window.dispatchEvent(new CompositionEvent('compositionstart'))
    next()
    expect(store.chosen).toBeUndefined()
    window.dispatchEvent(new CompositionEvent('compositionend'))
    next()
    await flushPromises()
    expect(store.chosen).toBe('i1')
    expect(view.page).toBe('decisions')
  })

  it('nimmt die Taste auch aus einem leeren Textfeld nicht (Q60, bedienung.md)', async () => {
    const { store, view, wrapper } = await setup([item('i1')])
    const field = wrapper.get('#feld').element as HTMLTextAreaElement
    field.focus()
    // Strg+Umschalt+K ist ein Kürzel des App-Menüs: Es kommt als Befehl an, nicht als Taste im Fenster.
    next()
    await flushPromises()
    expect(store.chosen).toBeUndefined()
    expect(view.page).toBeUndefined()
    expect(document.activeElement).toBe(field)
  })
})

describe('Neue Entscheidung trifft ein (Q97: im Terminal bleiben)', () => {
  it('der aktiven Terminal-Session ohne Eingabe: Die Seite bleibt zu, der Fokus bleibt, nur der Zähler steigt', async () => {
    const { store, view, wrapper, arrive } = await setup([])
    await showSession('s1')
    const button = wrapper.get('#knopf').element as HTMLButtonElement
    button.focus()
    await arrive([item('i1')])
    expect(view.page).toBeUndefined()
    expect(store.open).toBe(1)
    expect(document.activeElement).toBe(button)
  })

  it('mit leerem Feld im Fokus: Die Seite bleibt zu, der Fokus bleibt im Feld', async () => {
    const { view, wrapper, arrive } = await setup([])
    await showSession('s1')
    const field = wrapper.get('#feld').element as HTMLTextAreaElement
    field.focus()
    await arrive([item('i1')])
    expect(view.page).toBeUndefined()
    expect(document.activeElement).toBe(field)
  })

  it('für eine Session im Hintergrund: nur der Zähler steigt', async () => {
    const { store, view, arrive } = await setup([])
    await showSession('s2')
    await arrive([item('i1')])
    expect(view.page).toBeUndefined()
    expect(store.open).toBe(1)
  })
})

describe('„Nächste Entscheidung“ aus Menü und Kürzel (erweiterungen/19)', () => {
  it('folgt dem Befehl im Bereich der Erweiterung; endet er (abgeschaltet), tut der Befehl nichts mehr', async () => {
    const { store, view, api } = await setup([item('i1'), item('i2')])
    const scope = effectScope()
    scope.run(() => decisionEntryFollowers().forEach((follower) => follower.follow()))
    api.emit('app.commandRequested', 'next-decision')
    await flushPromises()
    expect(store.chosen).toBe('i1')
    expect(view.page).toBe('decisions')

    scope.stop()
    api.emit('app.commandRequested', 'next-decision')
    await flushPromises()
    expect(store.chosen).toBe('i1')
  })
})
