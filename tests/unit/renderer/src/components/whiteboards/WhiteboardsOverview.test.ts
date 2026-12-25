import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type { WhiteboardLibrary, WhiteboardScope } from '@src/shared/contract/whiteboard-library'
import { useWhiteboardScopeStore } from '@src/renderer/src/stores/whiteboard-scope'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardCreateDialogStore } from '@src/renderer/src/stores/whiteboard-create-dialog'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardCreateStore } from '@src/renderer/src/stores/whiteboard-create'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'

/** Ein Board aus der Übersicht im Canvas-Editor öffnen (whiteboard-canvas/01). */

vi.mock('@src/renderer/src/components/canvas/CanvasView.vue', () => ({
  __esModule: true,
  default: defineComponent({
    name: 'CanvasView',
    props: { path: String, scope: String, active: Boolean, name: String },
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

const libraryOf = (scope: WhiteboardScope): WhiteboardLibrary => ({
  scope,
  boards: [
    { id: 'a', path: scope === 'project' ? 'docs/plan.canvas' : 'Notiz.canvas', name: 'Plan', archived: false },
    { id: 'b', path: 'alt.canvas', name: 'Alt', archived: true }
  ],
  groups: [],
  templates: [],
  views: {},
  truncated: false
})

const board = JSON.stringify({ nodes: [{ id: 'n', type: 'text', text: 'Ziel', x: 0, y: 0, width: 300, height: 120 }] })

function mount() {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, ({ scope }) => libraryOf(scope))
  api.answer(contract.whiteboardLibrary.read, () => ({ kind: 'text', text: board, hash: 'h' }))
  const { wrapper } = mountWithApp(WhiteboardsOverview, { api })
  mounted = wrapper
  return wrapper
}

describe('Übersicht Whiteboards: Board öffnen', () => {
  it('listet die Boards des Bereichs ohne Archiv und öffnet eines im Editor', async () => {
    const wrapper = mount()
    await flushPromises()
    const boards = wrapper.findAll('.tile-open')
    expect(wrapper.findAll('.tile-name').map((b) => b.text())).toEqual(['Plan'])
    await boards[0]!.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
    expect(wrapper.get('.canvas-stub').text()).toBe('project:docs/plan.canvas')

    // Zurück führt die Seitenleiste (whiteboard-canvas/07): erst die Rückfrage des Boards, dann die Übersicht.
    expect(await useWhiteboardEditorStore().leave()).toBe(true)
    useWhiteboardLibraryStore().close()
    await flushPromises()
    expect(wrapper.find('.canvas-stub').exists()).toBe(false)
    expect(wrapper.get('#whiteboards-title').text()).toBe('Whiteboards')
  })

  it('öffnet ein persönliches Board in seinem Bereich', async () => {
    const wrapper = mount()
    useWhiteboardScopeStore().choose('personal')
    await flushPromises()
    await wrapper.get('.tile-open').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
    expect(wrapper.get('.canvas-stub').text()).toBe('personal:Notiz.canvas')
  })
})

describe('Übersicht Whiteboards: neues Board anlegen und zurück (whiteboard-canvas/02)', () => {
  it('öffnet den Dialog über der Übersicht, danach das neue Board; Zurück liest seine Kachel neu und behält den Filter', async () => {
    const boards = [...libraryOf('project').boards]
    const api = createFakeApi()
    api.answer(contract.whiteboardLibrary.library, ({ scope }) => ({ ...libraryOf(scope), boards: [...boards] }))
    api.answer(contract.whiteboardLibrary.read, () => ({ kind: 'text', text: board, hash: 'h' }))
    api.answer(contract.whiteboardLibrary.create, ({ name }) => {
      const path = `Whiteboards/${name}.canvas`
      boards.push({ id: path, path, name, archived: false })
      return { board: { id: path, path, name, archived: false } }
    })
    const { wrapper } = mountWithApp(WhiteboardsOverview, { api })
    mounted = wrapper
    const view = useViewStore()
    await view.navigate({ type: 'page', kind: 'whiteboards' })
    await flushPromises()
    const overview = useWhiteboardOverviewStore()
    overview.search('Sk')
    const navigate = vi.spyOn(view, 'navigate')

    await wrapper.get('.new-board').trigger('click')
    await flushPromises()
    expect(useWhiteboardCreateDialogStore().request).toEqual({ scope: 'project' })
    // Die Übersicht stand schon: kein neuer Schritt für Zurück.
    expect(navigate).not.toHaveBeenCalled()

    expect(await useWhiteboardCreateStore().create({ scope: 'project', name: 'Skizze' })).toBeUndefined()
    await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
    expect(wrapper.get('.canvas-stub').text()).toBe('project:Whiteboards/Skizze.canvas')
    api.whiteboardLibrary.read.mockClear()

    useWhiteboardLibraryStore().close()
    await flushPromises()
    expect(overview.query).toBe('Sk')
    expect(wrapper.findAll('.tile-name').map((tile) => tile.text())).toEqual(['Skizze'])
    expect(api.whiteboardLibrary.read).toHaveBeenCalledWith({
      scope: 'project',
      path: 'Whiteboards/Skizze.canvas'
    })
  })
})
