// Ticket 23 (Q58, Q59, Q69, Q79): Die Seite „Entscheidungen“ bleibt eine Liste; angeheftete Favoriten und Werkzeuge
// stehen oben, auch geschlossen, ohne dass dafür ein Gast startet. „Komponenten“ bleibt ganz unten im Sidepanel und
// zeigt Werkzeuge mit markierten agentenabhängigen Funktionen, Vorlagen nach Herkunft und die Bausteine mit
// MCP-Beispiel. Ein Werkzeug öffnet ohne Session und ohne Agent.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DecisionsView from '@src/renderer/src/components/interactions/DecisionsView.vue'
import { useInteractionLibraryStore } from '@src/renderer/src/stores/interaction-library'
import { useInteractionPinsStore } from '@src/renderer/src/stores/interaction-pins'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { interactionLibrary } from '@src/shared/contract/interaction-library'
import { interactionPins } from '@src/shared/contract/interaction-pins'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { PinKind } from '@src/shared/interactions/pins'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const options = [
  { id: 'side', label: 'Seitenleiste' },
  { id: 'top', label: 'Kopfleiste' }
]
const open: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', text: 'Welche Navigation?', options },
  changedAt: Date.now()
}
/** Ein geschlossener Bericht als Custom-Seite: Angeheftet bleibt er erreichbar, ohne dass sein Gast startet. */
const closedPage: FrameItem = {
  ...open,
  interactionId: 'i2',
  title: 'Alter Prüfstand',
  state: 'closed',
  changedAt: Date.now() - 30 * 86_400_000
}
const tool: FrameItem = {
  ...open,
  interactionId: 'i3',
  title: 'Release-Auswahl',
  sessionId: sid('weg'),
  block: 'choice',
  question: { id: 'optionId', text: 'Wer zuerst?', options }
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

afterEach(() => vi.unstubAllGlobals())

async function mountView(items: FrameItem[], pinned: Record<string, PinKind>) {
  const api = createFakeApi()
  api.answer(interactions.items, () => items)
  // Ein Baustein öffnet im Rahmen selbst (`local`), nur eine Custom-Seite bekommt einen Gast.
  api.answer(interactions.open, ({ interactionId }) =>
    interactionId === 'i3' ? { local: true as const } : { tabId: `g-${interactionId}` }
  )
  api.answer(interactionPins.list, () =>
    Object.entries(pinned).map(([interactionId, kind]) => ({ interactionId, kind }))
  )
  const set = vi.fn(({ interactionId, kind }: { interactionId: string; kind?: PinKind | undefined }) => ({
    interactionId,
    ...(kind && { kind })
  }))
  api.answer(interactionPins.set, set)
  api.answer(interactionLibrary.list, () => ({
    templates: [
      { id: 'team.pilot', version: 1, origin: 'team', goal: 'decision', title: 'Pilot', contentType: 'choice' },
      { id: 'personal.plan', version: 2, origin: 'personal', goal: 'decision', title: 'Plan', contentType: 'choice' }
    ],
    rejected: [{ file: 'boese.json', reason: 'invalid_input' }]
  }))
  const remove = vi.fn(({ id }: { id: string }) => ({ id }))
  api.answer(interactionLibrary.remove, remove)
  const mounted = mountWithApp(DecisionsView, { api, attach: true })
  // Die Session des Werkzeugs gibt es nicht mehr: kein Agent erreichbar.
  useSessionsStore().sessions = [session({ id: 's1', title: 'Planung', status: 'free' })]
  useInteractionsStore().follow()
  useInteractionPinsStore().follow()
  useInteractionLibraryStore().follow()
  await flushPromises()
  return { ...mounted, set, remove }
}

const sections = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper
    .findAll('[data-section]')
    .map((section) => [
      section.attributes('data-section'),
      section.findAll('.question-title').map((title) => title.text())
    ])

describe('Angeheftet oben in der Liste (Ticket 23)', () => {
  it('steht oben, auch geschlossen und unter dem Statusfilter, ohne dass sein Gast startet', async () => {
    const { wrapper, api } = await mountView([open, closedPage], { i2: 'favorite' })
    expect(sections(wrapper)).toEqual([
      ['pinned', ['Alter Prüfstand']],
      ['open', ['Navigation vergleichen']]
    ])
    expect(wrapper.get('[data-section="pinned"] h2').text()).toBe('Angeheftet')
    expect(api.interactions.open).not.toHaveBeenCalledWith({ interactionId: 'i2' })
    expect(useInteractionsStore().chosen).toBe('i1')
    await wrapper.get('[data-test="decision-status"]').setValue('open')
    expect(sections(wrapper)[0]).toEqual(['pinned', ['Alter Prüfstand']])
    expect(wrapper.findAll('nav')).toHaveLength(1)
    expect(wrapper.get('.decision-list').element.lastElementChild?.getAttribute('data-test')).toBe('components')
  })

  it('heftet aus dem Kopf an und löst wieder', async () => {
    const { wrapper, set } = await mountView([open], {})
    await wrapper.get('[data-test="pin"]').trigger('click')
    await flushPromises()
    expect(set).toHaveBeenLastCalledWith({ interactionId: 'i1', kind: 'favorite' })
    expect(sections(wrapper)[0]).toEqual(['pinned', ['Navigation vergleichen']])
    expect(wrapper.get('[data-test="pin"]').text()).toBe('Lösen')
    await wrapper.get('[data-test="pin"]').trigger('click')
    await flushPromises()
    expect(set).toHaveBeenLastCalledWith({ interactionId: 'i1' })
    expect(sections(wrapper)[0]?.[0]).toBe('open')
  })
})

describe('„Komponenten“ mit Werkzeugen, Vorlagen und Bausteinen (Ticket 23)', () => {
  it('markiert agentenabhängige Funktionen und öffnet das Werkzeug ohne Agent', async () => {
    const { wrapper } = await mountView([open, tool], { i3: 'tool' })
    expect(wrapper.get('[data-test="pinned-tool"]').text()).toContain('Werkzeug')
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    const shelf = wrapper.get('[data-tool="i3"]')
    expect(shelf.get('[data-test="tool-connection"]').text()).toBe('Ohne laufende Session')
    expect(shelf.get('[data-function="draft"]').text()).toBe('Auswahl vorbereiten · Lokal')
    expect(shelf.get('[data-function="send"]').text()).toBe('Antwort senden · Braucht Agent')
    await shelf.get('[data-test="tool-open"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.frame h2').text()).toBe('Release-Auswahl')
    // Der Baustein rendert im Rahmen aus dem gespeicherten Stand; ein Gast öffnet dafür nicht.
    expect(wrapper.find('[data-test="block-choice"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="block-choice"]').text()).toContain('Seitenleiste')
  })

  it('nennt als Wort, ob die Session des Werkzeugs läuft, ohne eine Verbindung zu behaupten', async () => {
    const { wrapper } = await mountView([{ ...tool, sessionId: sid('s1') }], { i3: 'tool' })
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-tool="i3"] [data-test="tool-connection"]').text()).toBe('Session läuft')
  })

  it('trennt Vorlagen nach Herkunft und nennt abgewiesene Teamdateien als gesperrt', async () => {
    const { wrapper } = await mountView([open], {})
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    const origins = wrapper
      .findAll('[data-origin]')
      .map((group) => [group.attributes('data-origin'), group.get('h3').text(), group.findAll('li').length])
    expect(origins).toEqual([
      ['app', 'App', 11],
      ['personal', 'Persönlich', 1],
      ['team', 'Team', 1]
    ])
    expect(wrapper.get('[data-test="rejected"]').text()).toContain('boese.json')
    expect(wrapper.get('[data-test="rejected"]').text()).toContain('Gesperrt')
  })

  it('entfernt eine Teamvorlage erst nach Bestätigung, weil die Datei im Repository endgültig weg ist (B24)', async () => {
    const { wrapper, remove } = await mountView([open], {})
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    const team = () => wrapper.get('[data-template="team.pilot"]')
    await team().get('[data-test="template-remove"]').trigger('click')
    await flushPromises()
    expect(remove).not.toHaveBeenCalled()
    expect(team().get('[data-test="template-remove-confirm"]').text()).toBe('Endgültig entfernen')
    await team().get('[data-test="template-remove-cancel"]').trigger('click')
    expect(team().find('[data-test="template-remove-confirm"]').exists()).toBe(false)
    await team().get('[data-test="template-remove"]').trigger('click')
    await team().get('[data-test="template-remove-confirm"]').trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledWith({ id: 'team.pilot' })
  })

  it('entfernt eine persönliche Vorlage ohne Rückfrage', async () => {
    const { wrapper, remove } = await mountView([open], {})
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-template="personal.plan"] [data-test="template-remove"]').trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledWith({ id: 'personal.plan' })
  })

  it('zeigt jeden Baustein mit seinem MCP-Beispiel', async () => {
    const { wrapper } = await mountView([open], {})
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-block]').map((row) => row.attributes('data-block'))).toEqual(QUICK_TYPE_NAMES)
    const choice = wrapper.get('[data-block="choice"]')
    expect(choice.get('summary').text()).toContain('Auswahl')
    expect(JSON.parse(choice.get('[data-test="block-call"]').text())).toMatchObject({ name: 'create_interaction' })
  })
})
