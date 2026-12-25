import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { entryPath } from '@src/shared/brands'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import type { Ticket } from '@src/shared/workflow/model'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { HASH, SAVE_DELAY_MS, open, openBoard as openProjectBoard, useCanvasView, written } from './CanvasView.testutil'

// Verknüpfte Quellen auf Boards und in der Vorschau (whiteboard-canvas/04).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

const boards: { unmount(): void }[] = []
afterEach(() => {
  for (const wrapper of boards.splice(0)) wrapper.unmount()
})

const DOC = JSON.stringify({
  nodes: [
    { id: 'f', type: 'file', x: 0, y: 0, width: 100, height: 50, file: 'docs/a.md' },
    {
      id: 't',
      type: 'file',
      x: 0,
      y: 100,
      width: 100,
      height: 50,
      file: '.scratch/demo/issues/04-quellen.md',
      minimap: { ref: { kind: 'ticket' } }
    },
    {
      id: 's',
      type: 'text',
      x: 0,
      y: 200,
      width: 100,
      height: 50,
      text: 'Session',
      minimap: { ref: { kind: 'session', id: 'abc' } }
    }
  ],
  edges: []
})

async function openBoard() {
  const save = vi.fn(() => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' }))
  const mounted = mountWithApp(CanvasView, {
    props: { path: 'plan.canvas', scope: 'personal', active: true, name: 'Plan' },
    api: { whiteboardLibrary: { save } },
    attach: true
  })
  boards.push(mounted.wrapper)
  mounted.api.emit('whiteboardLibrary.update', {
    scope: 'personal',
    path: 'plan.canvas',
    state: { kind: 'text', text: DOC, hash: HASH }
  })
  await flushPromises()
  return mounted
}

describe('Quellen auf einem Board der Bibliothek', () => {
  it('lässt die Dateiknoten im Ausschnitt über das Board beobachten und übernimmt nur dessen Stand', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = await openBoard()
    await vi.advanceTimersByTimeAsync(250)
    expect(api.whiteboardLibrary.watchFiles).toHaveBeenLastCalledWith({
      scope: 'personal',
      path: 'plan.canvas',
      files: ['docs/a.md', '.scratch/demo/issues/04-quellen.md']
    })
    expect(api.canvas.watchFiles).not.toHaveBeenCalled()
    const shown = () => (wrapper.vm as unknown as { files: Record<string, unknown> }).files
    const preview = { path: 'docs/a.md', preview: { kind: 'unavailable', reason: 'missing' } } as const
    api.emit('whiteboardLibrary.files', { scope: 'project', path: 'plan.canvas', files: { 'docs/a.md': preview } })
    await flushPromises()
    expect(shown()).toEqual({})
    api.emit('whiteboardLibrary.files', { scope: 'personal', path: 'plan.canvas', files: { 'docs/a.md': preview } })
    await flushPromises()
    expect(shown()).toEqual({ 'docs/a.md': preview })
  })

  it('schreibt nichts, solange Quellen nur angezeigt werden, und Entfernen der Karten löscht keine Quelle', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = await openBoard()
    useWorkflowStateStore().snapshot = {
      root: '.scratch',
      features: [],
      tickets: [{ path: entryPath('.scratch/demo/issues/04-quellen.md'), title: 'T', status: 'claimed' } as Ticket],
      unreadable: []
    }
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS * 2)
    expect(api.whiteboardLibrary.save).not.toHaveBeenCalled()

    flow.selectedNodes.value = [{ id: 't' }, { id: 's' }]
    await flushPromises()
    await wrapper.get('[aria-label="Weitere Aktionen zur Auswahl"]').trigger('click')
    await flushPromises()
    await wrapper
      .findAll('[role="menuitem"]')
      .find((item) => item.text() === 'Entfernen')!
      .trigger('click')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    const text = (api.whiteboardLibrary.save.mock.calls.at(-1) as unknown as [{ text: string }])[0].text
    expect((JSON.parse(text) as { nodes: { id: string }[] }).nodes.map((one) => one.id)).toEqual(['f'])
    expect(api.explorer.delete).not.toHaveBeenCalled()
  })
})

describe('Verschobene Dateien', () => {
  const missing = (path: string): Record<string, CanvasFilePreview> => ({
    [path]: { path: entryPath(path), preview: { kind: 'unavailable', reason: 'missing' } }
  })
  const files = (api: Awaited<ReturnType<typeof openProjectBoard>>['api'], now: Record<string, CanvasFilePreview>) =>
    api.emit('whiteboardLibrary.files', { scope: 'project', path: 'plan.canvas', files: now })
  const shown = (wrapper: Awaited<ReturnType<typeof openProjectBoard>>['wrapper']) =>
    (wrapper.vm as unknown as { lookup: { projectFiles(): readonly string[] | undefined } }).lookup.projectFiles()

  it('fragt den Dateiindex einmal für alle fehlenden Karten, erst wenn eine fehlt, und schreibt nichts', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = await openProjectBoard()
    api.search.markdownSuggestions.mockResolvedValue({
      documents: [{ path: 'archiv/a.md', headings: [] }],
      files: ['neu/b.png'],
      truncated: false
    })
    files(api, {
      'docs/da.md': { path: entryPath('docs/da.md'), preview: { kind: 'text', text: 'x', truncated: false, hash: 'h' } }
    })
    files(api, missing('src/index.ts'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(api.search.markdownSuggestions).not.toHaveBeenCalled()

    files(api, missing('docs/a.md'))
    files(api, missing('bilder/b.png'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(api.search.markdownSuggestions).toHaveBeenCalledOnce()
    expect(shown(wrapper)).toEqual(['archiv/a.md', 'neu/b.png'])

    // Dieselben fehlenden Dateien noch einmal: keine neue Suche.
    files(api, missing('docs/a.md'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(api.search.markdownSuggestions).toHaveBeenCalledOnce()
    files(api, missing('docs/c.md'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(api.search.markdownSuggestions).toHaveBeenCalledTimes(2)
    expect(api.canvas.save).not.toHaveBeenCalled()
  })

  it('eine gekürzte Liste oder eine gescheiterte Suche beweist keinen neuen Ort', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = await openProjectBoard()
    api.search.markdownSuggestions.mockResolvedValueOnce({ documents: [], files: ['neu/b.png'], truncated: true })
    files(api, missing('bilder/b.png'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown(wrapper)).toBeUndefined()
    api.search.markdownSuggestions.mockRejectedValueOnce(new Error('weg'))
    files(api, missing('docs/a.md'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown(wrapper)).toBeUndefined()
  })

  it('auf einem persönlichen Board sucht sie nicht: Seine Bezüge können aus einem anderen Projekt stammen', async () => {
    vi.useFakeTimers()
    const { api } = await openBoard()
    api.emit('whiteboardLibrary.files', { scope: 'personal', path: 'plan.canvas', files: missing('docs/a.md') })
    await vi.advanceTimersByTimeAsync(1000)
    expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  })
})

describe('Ticket aus der Dateisuche', () => {
  it('wird zur Ticketkarte, die nur die Art speichert', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = await open()
    useWorkflowStateStore().snapshot = {
      root: '.scratch',
      features: [],
      tickets: [{ path: entryPath('v/Notizen/neu.md'), title: 'Geheimer Titel', status: 'claimed' } as Ticket],
      unreadable: []
    }
    await wrapper
      .findAll('[aria-label="Canvas bearbeiten"] button')
      .find((b) => b.text() === 'Datei')!
      .trigger('click')
    await wrapper.get('.pick').trigger('click')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    const added = written(api).nodes[2]
    expect(added).toMatchObject({ type: 'file', file: 'v/Notizen/neu.md', minimap: { ref: { kind: 'ticket' } } })
    expect(JSON.stringify(added)).not.toContain('Geheimer Titel')
    expect(JSON.stringify(added)).not.toContain('claimed')
  })
})
