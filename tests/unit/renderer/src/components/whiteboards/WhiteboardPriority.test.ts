import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type { WhiteboardLibrary, WhiteboardMetaResult } from '@src/shared/contract/whiteboard-library'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'
import WhiteboardsPanel from '@src/renderer/src/components/whiteboards/WhiteboardsPanel.vue'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'

/** Anheften und manuell sortieren in Übersicht, Kachelmenü und Seitenleiste (whiteboards/05). */

vi.mock('@src/renderer/src/components/canvas/CanvasView.vue', () => ({
  __esModule: true,
  default: defineComponent({
    name: 'CanvasView',
    props: { path: String, scope: String },
    setup: (props, { expose }) => {
      expose({ confirmLeave: () => Promise.resolve(true) })
      return () => h('div', { class: 'canvas-stub' }, `${props.scope}:${props.path}`)
    }
  })
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ''
})

const library = (): WhiteboardLibrary => ({
  scope: 'project',
  boards: [
    { id: 'a', path: 'a.canvas', name: 'Alpha', archived: false },
    { id: 'b', path: 'b.canvas', name: 'Beta', archived: false },
    { id: 'c', path: 'c.canvas', name: 'Gamma', archived: false },
    { id: 'p', path: 'p.canvas', name: 'Plan', archived: false, group: 'g' }
  ],
  groups: [{ id: 'g', name: 'Produkt' }],
  templates: [],
  views: {},
  truncated: false
})

const Both = defineComponent({ setup: () => () => h('div', [h(WhiteboardsPanel), h(WhiteboardsOverview)]) })

function mount(answer: () => WhiteboardMetaResult = () => ({ ok: true })) {
  const api = createFakeApi()
  let loads = 0
  api.answer(contract.whiteboardLibrary.library, () => {
    loads++
    return library()
  })
  const written = vi.fn<
    (input: { scope: string; view: string; pinned: string[]; order: string[] }) => WhiteboardMetaResult
  >(() => answer())
  api.answer(contract.whiteboardLibrary.setView, written)
  const { wrapper } = mountWithApp(Both, { api, attach: true })
  mounted = wrapper
  return { wrapper, written, loads: () => loads }
}

type Wrapper = ReturnType<typeof mount>['wrapper']
const tiles = (wrapper: Wrapper) => wrapper.findAll('.board-tile').map((tile) => tile.attributes('data-id'))
const pin = (wrapper: Wrapper, id: string) => wrapper.get(`.board-tile[data-id="${id}"] .tile-pin`)
const pinRows = (wrapper: Wrapper) =>
  wrapper.findAll('li[data-key^="pin:"]').map((row) => row.attributes('data-key')!.slice('pin:'.length))

async function menuEntry(label: string): Promise<HTMLElement> {
  const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (item) => item.textContent?.trim() === label
  )
  return entry!
}

describe('Pin auf der Kachel', () => {
  it('heftet mit einem Klick an und löst wieder; Zustand, Name und Seitenleiste folgen', async () => {
    const { wrapper, written } = mount()
    await flushPromises()
    expect(pin(wrapper, 'b').attributes()).toMatchObject({ 'aria-pressed': 'false', 'aria-label': 'Beta anheften' })
    expect(wrapper.text()).toContain('Keine angeheftet')

    await pin(wrapper, 'b').trigger('click')
    await flushPromises()

    expect(written).toHaveBeenLastCalledWith({ scope: 'project', view: 'all', pinned: ['b'], order: [] })
    expect(pin(wrapper, 'b').attributes()).toMatchObject({ 'aria-pressed': 'true', 'aria-label': 'Beta loslösen' })
    expect(tiles(wrapper)).toEqual(['b', 'a', 'c', 'p'])
    expect(wrapper.findAll('.board-section-head').map((head) => head.text())).toEqual([
      'Angeheftet · 1',
      'Weitere Whiteboards · 3'
    ])
    expect(pinRows(wrapper)).toEqual(['b'])
    // Die Kachel steht jetzt im Abschnitt „Angeheftet“; der Fokus bleibt auf ihrem Pin.
    expect(document.activeElement).toBe(pin(wrapper, 'b').element)

    await pin(wrapper, 'b').trigger('click')
    await flushPromises()
    expect(written).toHaveBeenLastCalledWith({ scope: 'project', view: 'all', pinned: [], order: [] })
    expect(tiles(wrapper)).toEqual(['a', 'b', 'c', 'p'])
    expect(pinRows(wrapper)).toEqual([])
  })

  it('wirkt nur in der gezeigten Ansicht; der Wechsel erhält beide Zustände', async () => {
    const { wrapper, written } = mount()
    await flushPromises()
    await pin(wrapper, 'c').trigger('click')
    useWhiteboardOverviewStore().show('ungrouped')
    await flushPromises()

    expect(pin(wrapper, 'c').attributes('aria-pressed')).toBe('false')
    expect(pinRows(wrapper)).toEqual([])
    await pin(wrapper, 'a').trigger('click')
    expect(written).toHaveBeenLastCalledWith({ scope: 'project', view: 'ungrouped', pinned: ['a'], order: [] })

    useWhiteboardOverviewStore().show('all')
    await flushPromises()
    expect(pinRows(wrapper)).toEqual(['c'])
    useWhiteboardOverviewStore().show('ungrouped')
    await flushPromises()
    expect(pinRows(wrapper)).toEqual(['a'])
  })

  it('ein angeheftetes Board in der Seitenleiste wechselt aus einem offenen Board direkt dorthin', async () => {
    const { wrapper } = mount()
    await flushPromises()
    await pin(wrapper, 'b').trigger('click')
    useWhiteboardLibraryStore().open({ scope: 'project', path: 'a.canvas', name: 'Alpha' })
    await flushPromises()
    expect(wrapper.find('.canvas-stub').text()).toBe('project:a.canvas')

    await wrapper.get('li[data-key="pin:b"]').trigger('click')
    await flushPromises()

    expect(useWhiteboardLibraryStore().opened).toMatchObject({ path: 'b.canvas', name: 'Beta' })
    expect(wrapper.find('.canvas-stub').text()).toBe('project:b.canvas')
    expect(wrapper.get('li[data-key="pin:b"]').attributes('aria-current')).toBe('true')
  })

  it('nimmt einen abgewiesenen Pin zurück, lädt den gespeicherten Stand und nennt den Grund', async () => {
    const { wrapper, loads } = mount(() => ({ reason: 'read-only', entry: 'whiteboard-views.json' }))
    await flushPromises()
    const before = loads()

    await pin(wrapper, 'a').trigger('click')
    await flushPromises()

    expect(loads()).toBeGreaterThan(before)
    expect(pin(wrapper, 'a').attributes('aria-pressed')).toBe('false')
    expect(useNoticesStore().items).toEqual([
      expect.objectContaining({ tone: 'error', text: expect.stringContaining('whiteboard-views.json') as string })
    ])
  })

  it('nennt auch einen Grund, wenn die Anfrage selbst scheitert; ein geschriebener Pin meldet nichts', async () => {
    const answers: (() => WhiteboardMetaResult)[] = [
      () => ({ ok: true }),
      () => {
        throw new Error('weg')
      }
    ]
    const { wrapper } = mount(() => answers.shift()!())
    await flushPromises()

    await pin(wrapper, 'a').trigger('click')
    await flushPromises()
    expect(useNoticesStore().items).toEqual([])

    await pin(wrapper, 'b').trigger('click')
    await flushPromises()
    expect(useNoticesStore().items.map((notice) => notice.tone)).toEqual(['error'])
  })
})

describe('Umordnen', () => {
  async function drag(wrapper: Wrapper, from: string, onto: string): Promise<void> {
    const item = (id: string) => wrapper.get(`.board-tile[data-id="${id}"]`)
    await item(from).trigger('dragstart')
    await item(onto).trigger('dragover')
    await item(onto).trigger('drop')
    await item(from).trigger('dragend')
    await flushPromises()
  }

  it('Ziehen und „Nach vorne“ im Kachelmenü führen zur selben Reihenfolge', async () => {
    const dragged = mount()
    await flushPromises()
    await drag(dragged.wrapper, 'c', 'b')
    const byDrag = dragged.written.mock.lastCall?.[0]
    expect(byDrag).toEqual({ scope: 'project', view: 'all', pinned: [], order: ['a', 'c', 'b', 'p'] })
    expect(tiles(dragged.wrapper)).toEqual(['a', 'c', 'b', 'p'])
    dragged.wrapper.unmount()
    document.body.innerHTML = ''

    const keyed = mount()
    await flushPromises()
    await keyed.wrapper.get('.board-tile[data-id="c"]').trigger('contextmenu')
    ;(await menuEntry('Nach vorne')).click()
    await flushPromises()
    expect(keyed.written.mock.lastCall?.[0]).toEqual(byDrag)
  })

  it('ordnet nur innerhalb eines Abschnitts; am Rand ist der Menüeintrag gesperrt', async () => {
    const { wrapper, written } = mount()
    await flushPromises()
    await pin(wrapper, 'c').trigger('click')
    await flushPromises()
    const calls = written.mock.calls.length

    await drag(wrapper, 'a', 'c')
    expect(written.mock.calls.length).toBe(calls)

    await wrapper.get('.board-tile[data-id="c"]').trigger('contextmenu')
    expect((await menuEntry('Loslösen')).getAttribute('aria-disabled')).not.toBe('true')
    expect((await menuEntry('Nach vorne')).getAttribute('aria-disabled')).toBe('true')
    expect((await menuEntry('Nach hinten')).getAttribute('aria-disabled')).toBe('true')
  })

  it('springt eine abgewiesene Reihenfolge zurück, steht der Grund da', async () => {
    const { wrapper } = mount(() => ({ reason: 'failed', entry: 'whiteboard-views.json' }))
    await flushPromises()
    await drag(wrapper, 'c', 'b')

    expect(tiles(wrapper)).toEqual(['a', 'b', 'c', 'p'])
    expect(useNoticesStore().items.map((notice) => notice.text)).toEqual([
      expect.stringContaining('whiteboard-views.json')
    ])
  })

  it('verliert beim Filtern keine Ordnung der ausgeblendeten Boards', async () => {
    const { wrapper, written } = mount()
    await flushPromises()
    useWhiteboardOverviewStore().search('l')
    await flushPromises()
    expect(tiles(wrapper)).toEqual(['a', 'p'])

    await drag(wrapper, 'p', 'a')
    expect(written.mock.lastCall?.[0]?.order).toEqual(['p', 'a', 'b', 'c'])
    useWhiteboardOverviewStore().search('')
    await flushPromises()
    expect(tiles(wrapper)).toEqual(['p', 'a', 'b', 'c'])
  })
})
