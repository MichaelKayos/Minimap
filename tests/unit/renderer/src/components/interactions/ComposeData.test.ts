// Ticket 37: Der Datenknoten im Compose-Baum zeigt Diagramm, zugängliche Tabelle und Beleg über denselben
// Datensatz. Wählen, Sortieren und Fokus senden nichts; die Sortierung behält die gewählte Zeile. Ein Beleg öffnet
// die Stelle nur, wenn der Hauptprozess die Datei der Umgebung bestätigt; eine fehlende Quelle steht als fehlend da.
// Erst ein ausdrücklicher Kommentar geht mit dem Anker der Zeile an den Hauptprozess.
import { flushPromises } from '@vue/test-utils'
import data from '@fixtures/agent-driven-interactions/quick/compose-data.json'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ComposeBlock from '@src/renderer/src/components/interactions/ComposeBlock.vue'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { entryPath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { composeNodesSchema } from '@src/shared/interactions/quick/compose-tree'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const opened = vi.hoisted(() => vi.fn())
vi.mock('@src/renderer/src/composables/use-open-file', () => ({ useOpenFile: () => opened }))

const itemOf = (children: unknown = data.example.content.children): FrameItem => ({
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'compose',
  question: { id: 'values', text: 'Langsame Endpunkte', options: [] },
  compose: v.parse(composeNodesSchema, children)
})

beforeEach(() => opened.mockReset())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mount(item = itemOf(), existing: EntryPath | null = entryPath('bench', 'latency.csv')) {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) => entries.map(() => existing))
  api.answer(interactions.comment, () => ({ ...item }))
  const mounted = mountWithApp(ComposeBlock, { props: { item }, attach: true, api })
  return { ...mounted, wrapper: mounted.wrapper }
}

type Wrapper = ReturnType<typeof mount>['wrapper']
const pick = async (wrapper: Wrapper, name: string) => {
  const button = wrapper.findAll('tbody th button').find((each) => each.text() === name)!
  await button.trigger('click')
  await flushPromises()
}
const pressed = (wrapper: Wrapper) =>
  wrapper.findAll('tbody th button[aria-pressed="true"]').map((button) => button.text())
/** Ob irgendein Eintrag der Fragen an den Hauptprozess ging, der etwas setzt oder sendet. */
const transmitted = (api: ReturnType<typeof mount>['api']) =>
  [api.interactions.select, api.interactions.send, api.interactions.comment].some((call) => call.mock.calls.length)

describe('Datenknoten im Baustein compose', () => {
  it('zeigt Tabelle und Diagramm mit denselben Werten und Einheiten', async () => {
    const { wrapper } = mount()
    expect(wrapper.findAll('thead th').map((cell) => cell.text())).toEqual(['Endpunkt', 'p95 (ms)', 'Beleg'])
    expect(wrapper.findAll('tbody td.number').map((cell) => cell.text())).toEqual(['420', '95', 'Kein Wert', '3'])
    const chart = wrapper.findAll('[role="group"] button').find((button) => button.text() === 'Diagramm')!
    await chart.trigger('click')
    expect(wrapper.findAll('.bars .value').map((value) => value.text())).toEqual([
      '420 ms',
      '95 ms',
      'Kein Wert',
      '3 ms'
    ])
    expect(wrapper.findAll('.bars .label').map((label) => label.text())).toEqual([
      '/search',
      '/login',
      '/export',
      '/health'
    ])
  })

  it('behält die gewählte Zeile beim Sortieren und sendet bei Wahl, Sortierung und Fokus nichts', async () => {
    const { wrapper, api } = mount()
    await pick(wrapper, '/login')
    await wrapper.findAll('thead th')[1]!.get('button').trigger('click')
    expect(wrapper.findAll('tbody th').map((cell) => cell.text())).toEqual(['/health', '/login', '/search', '/export'])
    expect(pressed(wrapper)).toEqual(['/login'])
    expect(wrapper.get('.evidence strong').text()).toBe('/login')
    expect(document.activeElement).toBe(wrapper.get('.evidence').element)
    expect(transmitted(api)).toBe(false)
  })

  it('behält die Wahl auch, wenn die Sortierung die Zeile hinter die erste Seite schiebt', async () => {
    const [node, choice] = data.example.content.children
    const rows = Array.from({ length: 25 }, (_, index) => ({ rowId: `r${index}`, cells: [`/e${index}`, index] }))
    const { wrapper } = mount(itemOf([{ ...node, rows, sources: [] }, choice]))
    await pick(wrapper, '/e0')
    const sort = wrapper.findAll('thead th')[1]!.get('button')
    await sort.trigger('click')
    await sort.trigger('click')
    expect(pressed(wrapper)).toEqual([])
    expect(wrapper.get('.evidence strong').text()).toBe('/e0')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Weitere Zeilen anzeigen')!
      .trigger('click')
    expect(pressed(wrapper)).toEqual(['/e0'])
  })

  it('öffnet die Stelle des Belegs an der genannten Zeile', async () => {
    const { wrapper, api } = mount()
    await pick(wrapper, '/search')
    await wrapper.get('[data-test="open-source"]').trigger('click')
    await flushPromises()
    expect(api.explorer.existingFiles).toHaveBeenCalledWith(['bench/latency.csv'])
    expect(opened).toHaveBeenCalledWith('bench/latency.csv', { line: 12 })
    expect(transmitted(api)).toBe(false)
  })

  it('nennt eine Datei außerhalb der Umgebung als Wort und öffnet nichts', async () => {
    const { wrapper } = mount(itemOf(), null)
    await pick(wrapper, '/login')
    await wrapper.get('[data-test="open-source"]').trigger('click')
    await flushPromises()
    expect(opened).not.toHaveBeenCalled()
    expect(wrapper.get('[role="status"]').text()).toBe('Datei nicht in der Umgebung')
  })

  // Review A17: Ein Beleg einer anderen Revision passt nicht zur Zeile von heute; er öffnet den heutigen Stand als solchen.
  it('öffnet bei einem Beleg einer anderen Revision den heutigen Stand ohne die alte Zeile und sagt es', async () => {
    const { wrapper } = mount()
    await pick(wrapper, '/login')
    const button = wrapper.get('[data-test="open-source"]')
    expect(button.text()).toBe('Heutigen Stand öffnen')
    await button.trigger('click')
    await flushPromises()
    expect(opened).toHaveBeenCalledWith('bench/latency.csv', undefined)
  })

  it('nennt einen gescheiterten Abruf als eigenes Wort, nicht als fehlende Datei', async () => {
    const { wrapper, api } = mount()
    api.explorer.existingFiles.mockRejectedValue(new Error('IPC'))
    await pick(wrapper, '/search')
    await wrapper.get('[data-test="open-source"]').trigger('click')
    await flushPromises()
    expect(opened).not.toHaveBeenCalled()
    expect(wrapper.get('[role="status"]').text()).toBe('Stelle nicht geöffnet')
  })

  it('zeigt eine fehlende Quelle als fehlend, ohne Stelle zum Öffnen', async () => {
    const { wrapper } = mount()
    await pick(wrapper, '/export')
    expect(wrapper.get('.evidence .unchecked').text()).toBe('Ungeprüft · Quelle fehlt')
    expect(wrapper.find('[data-test="open-source"]').exists()).toBe(false)
    expect(wrapper.findAll('tbody td.state').map((cell) => cell.text())).toEqual([
      'Zugeordnet',
      'Ungeprüft',
      'Ungeprüft',
      'Ungeprüft'
    ])
  })

  it('sendet erst den ausdrücklichen Kommentar, mit dem Anker der gewählten Zeile', async () => {
    const { wrapper, api } = mount()
    await pick(wrapper, '/login')
    await wrapper.get('[data-test="comment"]').trigger('click')
    expect(api.interactions.comment).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('  Warum so schnell?  ')
    expect(wrapper.get('textarea').attributes('aria-label')).toBe('Kommentar zu /login')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.interactions.comment).toHaveBeenCalledTimes(1)
    expect(api.interactions.comment.mock.lastCall?.[0]).toMatchObject({
      interactionId: 'i1',
      version: 1,
      anchor: 'latency/login',
      comment: 'Warum so schnell?'
    })
    expect(wrapper.get('[role="status"]').text()).toBe('Kommentar gesendet')
    expect(api.interactions.select).not.toHaveBeenCalled()
  })

  it('sendet mit Strg/Cmd+Enter im Feld den Kommentar, nie die Hauptaktion des Rahmens', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
    vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
    const api = createFakeApi()
    api.answer(interactions.open, () => ({ local: true }))
    api.answer(interactions.comment, () => itemOf())
    const item = { ...itemOf(), values: data.answer }
    const { wrapper } = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
    await flushPromises()
    await pick(wrapper, '/login')
    await wrapper.get('[data-test="comment"]').trigger('click')
    const press = async () => {
      await wrapper.get('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true, metaKey: true })
      await flushPromises()
    }
    await press()
    expect(api.interactions.comment).not.toHaveBeenCalled()
    expect(api.interactions.send).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('Woher?')
    await press()
    expect(api.interactions.comment).toHaveBeenCalledTimes(1)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('bietet keinen Kommentar an, solange die Frage gesperrt ist', async () => {
    const { wrapper } = mountWithApp(ComposeBlock, { props: { item: itemOf(), locked: true }, attach: true })
    await pick(wrapper, '/login')
    expect(wrapper.get('[data-test="comment"]').attributes('disabled')).toBeDefined()
  })
})
