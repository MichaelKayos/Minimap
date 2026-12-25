import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type { CanvasState } from '@src/shared/canvas/model'
import type { WhiteboardLibrary } from '@src/shared/contract/whiteboard-library'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'

/** Kacheln der Übersicht: Vorschau, Suche, Ansicht und Fehler je Kachel (whiteboards/03). */

vi.mock('@src/renderer/src/components/canvas/CanvasView.vue', () => ({
  __esModule: true,
  default: defineComponent({
    name: 'CanvasView',
    props: { path: String, scope: String, active: Boolean },
    setup: (props, { expose }) => {
      expose({ confirmLeave: () => Promise.resolve(true) })
      return () => h('div', { class: 'canvas-stub' }, `${props.scope}:${props.path}`)
    }
  })
}))

/** Eine Kachel kommt sofort ins Bild, sobald sie beobachtet wird. */
class SeenAtOnce {
  private readonly report: IntersectionObserverCallback
  constructor(report: IntersectionObserverCallback) {
    this.report = report
  }
  observe(target: Element): void {
    this.report([{ isIntersecting: true, target } as IntersectionObserverEntry], this as never)
  }
  unobserve(): void {}
  disconnect(): void {}
}

let mounted: { unmount(): void } | undefined
beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', SeenAtOnce)
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
})

const canvasText = (...texts: string[]): CanvasState => ({
  kind: 'text',
  hash: texts.join('|'),
  text: JSON.stringify({
    nodes: texts.map((text, i) => ({ id: `n${i}`, type: 'text', text, x: i * 400, y: 0, width: 300, height: 120 })),
    edges: []
  })
})

const library: WhiteboardLibrary = {
  scope: 'project',
  boards: [
    { id: 'plan', path: 'plan.canvas', name: 'Release-Plan', archived: false },
    { id: 'fehlt', path: 'fehlt.canvas', name: 'Fehlt', archived: false },
    { id: 'kaputt', path: 'kaputt.canvas', name: 'Kaputt', archived: false },
    { id: 'wirft', path: 'wirft.canvas', name: 'Wirft', archived: false },
    { id: 'retro', path: 'retro.canvas', name: 'Release-Retro', archived: false, group: 'g' },
    { id: 'alt', path: 'alt.canvas', name: 'Release alt', archived: true }
  ],
  groups: [{ id: 'g', name: 'Produkt' }],
  templates: [],
  views: {},
  truncated: false
}

function mount(read: (path: string) => CanvasState, boards: WhiteboardLibrary = library) {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, () => boards)
  api.answer(contract.whiteboardLibrary.read, ({ path }) => read(path))
  const { wrapper } = mountWithApp(WhiteboardsOverview, { api, attach: true })
  mounted = wrapper
  return { wrapper, api }
}

const defaultRead = (path: string): CanvasState => {
  if (path === 'fehlt.canvas') return { kind: 'unavailable', reason: 'missing' }
  if (path === 'kaputt.canvas') return { kind: 'text', text: '{kaputt', hash: 'k' }
  if (path === 'wirft.canvas') throw new Error('Kanal zu')
  if (path === 'retro.canvas')
    return {
      kind: 'text',
      hash: 'r',
      text: JSON.stringify({
        nodes: [{ id: 'r', type: 'text', text: 'Rot', color: '1', x: 0, y: 0, width: 300, height: 120 }]
      })
    }
  return canvasText('Ziel', 'Weg')
}

const tile = (wrapper: ReturnType<typeof mount>['wrapper'], id: string) => wrapper.get(`.board-tile[data-id="${id}"]`)
const names = (wrapper: ReturnType<typeof mount>['wrapper']) => wrapper.findAll('.tile-name').map((name) => name.text())

describe('Übersicht Whiteboards: Kacheln', () => {
  it('zeigt jedes Board ohne Archiv als Kachel mit Vorschau, Name und Gruppe', async () => {
    const { wrapper } = mount(defaultRead)
    await flushPromises()
    expect(names(wrapper)).toEqual(['Release-Plan', 'Fehlt', 'Kaputt', 'Wirft', 'Release-Retro'])
    const plan = tile(wrapper, 'plan')
    expect(plan.findAll('svg rect')).toHaveLength(2)
    expect(plan.findAll('svg text').map((text) => text.text())).toEqual(['Ziel', 'Weg'])
    expect(plan.get('.tile-meta').text()).toBe('Ohne Gruppe')
    expect(tile(wrapper, 'retro').get('.tile-meta').text()).toBe('Produkt')
    // Die Farbe des Knotens gilt gegen die Vorgabe des Stils, darum inline.
    expect(tile(wrapper, 'retro').get('svg rect').attributes('style')).toMatch(/stroke: (#[0-9a-f]{6}|rgb)/)
    expect(plan.get('svg rect').attributes('style')).toBeUndefined()
  })

  it('eine fehlende, ungültige oder nicht lesbare Datei zeigt ihren Fehler nur auf ihrer Kachel', async () => {
    const { wrapper } = mount(defaultRead)
    await flushPromises()
    expect(tile(wrapper, 'fehlt').get('.problem').text()).toBe('Datei fehlt')
    expect(tile(wrapper, 'kaputt').get('.problem').text()).toBe('Kein gültiges Canvas')
    expect(tile(wrapper, 'wirft').get('.problem').text()).toBe('Nicht lesbar')
    expect(tile(wrapper, 'fehlt').get('.tile-open').attributes('aria-label')).toBe('Fehlt · Datei fehlt · Ohne Gruppe')
    expect(tile(wrapper, 'plan').find('.problem').exists()).toBe(false)
    expect(tile(wrapper, 'retro').findAll('svg rect')).toHaveLength(1)

    await tile(wrapper, 'plan').get('.tile-open').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
    expect(wrapper.get('.canvas-stub').text()).toBe('project:plan.canvas')
  })

  it('Suche und Ansicht wirken zusammen; leer und kein Treffer sind verschieden', async () => {
    const { wrapper } = mount(defaultRead)
    await flushPromises()
    await wrapper.get('input[type="search"]').setValue('release')
    expect(names(wrapper)).toEqual(['Release-Plan', 'Release-Retro'])
    useWhiteboardOverviewStore().show('ungrouped')
    await flushPromises()
    expect(names(wrapper)).toEqual(['Release-Plan'])
    expect(wrapper.get('#whiteboards-title').text()).toBe('Ohne Gruppe')
    await wrapper.get('input[type="search"]').setValue('Retro')
    expect(names(wrapper)).toEqual([])
    expect(wrapper.get('.empty').text()).toBe('Keine Treffer')
  })

  it('ein Bereich ohne Boards ist leer, nicht ohne Treffer', async () => {
    const { wrapper } = mount(defaultRead, { ...library, boards: [] })
    await flushPromises()
    await wrapper.get('input[type="search"]').setValue('x')
    expect(wrapper.get('.empty').text()).toBe('Noch keine Whiteboards')
  })

  it('nach dem Editor: derselbe Ausschnitt, Fokus auf der Kachel, Vorschau neu gelesen', async () => {
    let saved = false
    const { wrapper, api } = mount((path) => (saved && path === 'plan.canvas' ? canvasText('Neu') : defaultRead(path)))
    await flushPromises()
    await wrapper.get('input[type="search"]').setValue('plan')
    useWhiteboardOverviewStore().show('ungrouped')
    await flushPromises()
    expect(
      tile(wrapper, 'plan')
        .findAll('svg text')
        .map((text) => text.text())
    ).toEqual(['Ziel', 'Weg'])

    await tile(wrapper, 'plan').get('.tile-open').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
    saved = true
    // Zurück führt die Seitenleiste (whiteboard-canvas/07): erst die Rückfrage des Boards, dann die Übersicht.
    expect(await useWhiteboardEditorStore().leave()).toBe(true)
    useWhiteboardLibraryStore().close()
    await flushPromises()

    expect(wrapper.find('.canvas-stub').exists()).toBe(false)
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('plan')
    expect(wrapper.get('#whiteboards-title').text()).toBe('Ohne Gruppe')
    expect(names(wrapper)).toEqual(['Release-Plan'])
    expect(document.activeElement).toBe(tile(wrapper, 'plan').get('.tile-open').element)
    await vi.waitFor(() =>
      expect(
        tile(wrapper, 'plan')
          .findAll('svg text')
          .map((text) => text.text())
      ).toEqual(['Neu'])
    )
    // Gelesen, nie geschrieben: Die Übersicht hat keine Nebenwirkung auf die Dateien.
    expect(api.whiteboardLibrary.save).not.toHaveBeenCalled()
  })
})

describe('Gleichnamige Boards', () => {
  const at = (path: string, name: string) => ({ id: path, path, name, archived: false })
  const same: WhiteboardLibrary = {
    ...library,
    boards: [at('docs/Plan.canvas', 'Plan'), at('plan.canvas', 'plan'), at('docs/Retro.canvas', 'Retro')]
  }

  it('nennen ihren Ordner, sichtbar und vorgelesen; ein einzelnes nicht', async () => {
    const { wrapper } = mount(defaultRead, same)
    useEnvironmentStore().environment = { name: 'Shop', path: 'C:/shop' } as never
    await flushPromises()
    const seen = (id: string) => [
      tile(wrapper, id).get('.tile-meta').text(),
      tile(wrapper, id).get('.tile-open').attributes('aria-label')
    ]
    expect(seen('docs/Plan.canvas')).toEqual(['docs · Ohne Gruppe', 'Plan · docs · Ohne Gruppe'])
    expect(seen('plan.canvas')).toEqual(['Shop · Ohne Gruppe', 'plan · Shop · Ohne Gruppe'])
    expect(seen('docs/Retro.canvas')).toEqual(['Ohne Gruppe', 'Retro · Ohne Gruppe'])
  })

  it('eine gekürzte Bibliothek sagt es', async () => {
    const { wrapper } = mount(defaultRead, { ...same, truncated: true })
    await flushPromises()
    expect(wrapper.text()).toContain('Liste gekürzt')
  })
})
