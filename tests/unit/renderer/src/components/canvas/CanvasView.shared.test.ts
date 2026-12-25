import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import type { WhiteboardScope } from '@src/shared/contract/whiteboard-library'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import { HASH, SAVE_DELAY_MS, TEXT, answerAsk, useCanvasView } from './CanvasView.testutil'

// Explorer und Whiteboard-Bibliothek zeigen dieselbe Datei mit demselben Dokument (whiteboard-canvas/01).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

const saved = (hash: string) => () => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash })
const failed = () => Promise.resolve<CanvasSaveResult>({ kind: 'failed', reason: 'failed', entry: 'plan.canvas' })

/** Die Vorschau im Feld p1 und, im selben Fenster, das Board aus der Bibliothek. */
function openBoth(scope: WhiteboardScope = 'project', save = saved('h2')) {
  const explorer = mountWithApp(CanvasView, {
    props: { path: 'plan.canvas', pane: 'p1', active: true },
    api: { canvas: { save }, whiteboardLibrary: { save } },
    attach: true
  })
  const library = () =>
    mountWithApp(CanvasView, {
      props: { path: 'plan.canvas', scope, active: false },
      api: explorer.api,
      pinia: explorer.pinia,
      attach: true
    })
  return { explorer, library, api: explorer.api }
}

const nodesOf = (wrapper: ReturnType<typeof mountWithApp>['wrapper']) =>
  wrapper.getComponent({ name: 'VueFlow' }).props('nodes') as { id: string }[]

/** „Text“ in der Leiste der Vorschau oder, im Board, in den Zeichenwerkzeugen (whiteboard-canvas/07). */
async function addText(wrapper: ReturnType<typeof mountWithApp>['wrapper']): Promise<void> {
  await wrapper
    .findAll('[aria-label="Canvas bearbeiten"] button, [aria-label="Zeichenwerkzeuge"] button')
    .find((b) => b.text() === 'Text' || b.attributes('aria-label') === 'Text')!
    .trigger('click')
  await flushPromises()
}

describe('CanvasView: ein Dokument für Explorer und Bibliothek', () => {
  it('zeigt eine Änderung aus dem Explorer sofort im Board und schreibt sie einmal', async () => {
    vi.useFakeTimers()
    const { explorer, library, api } = openBoth()
    api.emit('canvas.update', { slot: 'p1', path: 'plan.canvas', state: { kind: 'text', text: TEXT, hash: HASH } })
    await flushPromises()
    const board = library()
    await flushPromises()
    expect(api.whiteboardLibrary.show).toHaveBeenCalledWith({ scope: 'project', path: 'plan.canvas' })
    // Ohne eigene Meldung: Das Board hat den Stand, den der Explorer schon gelesen hat.
    expect(nodesOf(board.wrapper)).toHaveLength(2)

    await addText(explorer.wrapper)
    expect(nodesOf(board.wrapper)).toHaveLength(3)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(api.canvas.save).toHaveBeenCalledTimes(1)
    expect(api.canvas.save).toHaveBeenCalledWith(expect.objectContaining({ path: 'plan.canvas', baseHash: HASH }))
    expect(api.whiteboardLibrary.save).not.toHaveBeenCalled()
    board.wrapper.unmount()
    explorer.wrapper.unmount()
  })

  it('behält einen nicht geschriebenen Stand beim Wechsel vom Explorer in die Bibliothek', async () => {
    const save = vi.fn(failed)
    const { explorer, library, api } = openBoth('project', save)
    api.emit('canvas.update', { slot: 'p1', path: 'plan.canvas', state: { kind: 'text', text: TEXT, hash: HASH } })
    await flushPromises()
    await addText(explorer.wrapper)
    explorer.wrapper.unmount()
    // Beim Schließen versucht die Ansicht dreimal zu schreiben (`canvas/leave.ts`).
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(3))
    await flushPromises()

    const board = library()
    await flushPromises()
    expect(nodesOf(board.wrapper)).toHaveLength(3)
    // Geht es wieder, schreibt die Bibliothek den gehaltenen Stand auf den zuletzt gelesenen.
    save.mockImplementation(saved('h2'))
    board.wrapper.unmount()
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(4))
    expect(save.mock.calls[3]).toEqual([expect.objectContaining({ baseHash: HASH })])
  })

  it('hält nach „Verwerfen“ nichts zurück: Die Bibliothek liest die Datei neu', async () => {
    const save = vi.fn(failed)
    const { explorer, library, api } = openBoth('project', save)
    api.emit('canvas.update', { slot: 'p1', path: 'plan.canvas', state: { kind: 'text', text: TEXT, hash: HASH } })
    await flushPromises()
    await addText(explorer.wrapper)
    const leaving = (explorer.wrapper.vm as unknown as { confirmLeave(): Promise<boolean> }).confirmLeave()
    await answerAsk('discard')
    expect(await leaving).toBe(true)
    explorer.wrapper.unmount()
    // Je Schließen drei Versuche (`canvas/leave.ts`): bei der Rückfrage und beim Abbau.
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(6))
    await flushPromises()

    const board = library()
    await flushPromises()
    expect(board.wrapper.text()).toContain('Canvas wird gelesen …')
    api.emit('whiteboardLibrary.update', {
      scope: 'project',
      path: 'plan.canvas',
      state: { kind: 'text', text: TEXT, hash: HASH }
    })
    await flushPromises()
    expect(nodesOf(board.wrapper)).toHaveLength(2)
    board.wrapper.unmount()
  })

  it('hält eine nie gelesene Canvas nicht fest', async () => {
    const { explorer, library, api } = openBoth()
    api.emit('canvas.update', {
      slot: 'p1',
      path: 'plan.canvas',
      state: { kind: 'unavailable', reason: 'missing' }
    })
    await flushPromises()
    explorer.wrapper.unmount()
    await flushPromises()
    const board = library()
    await flushPromises()
    expect(board.wrapper.text()).toContain('Canvas wird gelesen …')
    board.wrapper.unmount()
  })

  it('schreibt im Konflikt nicht über die geänderte Datei, sondern führt zusammen', async () => {
    vi.useFakeTimers()
    const changed = TEXT.replace('Zwei', 'Außen')
    const save = vi
      .fn<() => Promise<CanvasSaveResult>>()
      .mockResolvedValueOnce({ kind: 'changed', state: { kind: 'text', text: changed, hash: 'außen' } })
      .mockResolvedValue({ kind: 'saved', hash: 'h3' })
    const { explorer, library, api } = openBoth('project', save)
    const board = library()
    api.emit('whiteboardLibrary.update', {
      scope: 'project',
      path: 'plan.canvas',
      state: { kind: 'text', text: TEXT, hash: HASH }
    })
    await flushPromises()
    await addText(board.wrapper)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls.map((call) => (call as unknown as [{ baseHash: string }])[0].baseHash)).toEqual([
      HASH,
      'außen'
    ])
    const last = JSON.parse((save.mock.calls[1] as unknown as [{ text: string }])[0].text) as {
      nodes: { text?: string }[]
    }
    expect(last.nodes.map((n) => n.text)).toContain('Außen')
    expect(last.nodes).toHaveLength(3)
    board.wrapper.unmount()
    explorer.wrapper.unmount()
  })
})

describe('CanvasView: ein persönliches Board', () => {
  it('liest und schreibt im Profil, nie über die Canvas des Projekts', async () => {
    vi.useFakeTimers()
    const { explorer, library, api } = openBoth('personal')
    api.emit('canvas.update', { slot: 'p1', path: 'plan.canvas', state: { kind: 'text', text: TEXT, hash: HASH } })
    const board = library()
    api.emit('whiteboardLibrary.update', {
      scope: 'personal',
      path: 'plan.canvas',
      state: { kind: 'text', text: JSON.stringify({ nodes: [], edges: [] }), hash: 'p' }
    })
    await flushPromises()
    // Gleicher Pfad, anderer Bereich: ein eigenes Dokument.
    expect(nodesOf(board.wrapper)).toHaveLength(0)
    expect(nodesOf(explorer.wrapper)).toHaveLength(2)

    await addText(board.wrapper)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(api.whiteboardLibrary.save).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'personal', path: 'plan.canvas', baseHash: 'p' })
    )
    expect(api.canvas.save).not.toHaveBeenCalled()
    expect(nodesOf(explorer.wrapper)).toHaveLength(2)

    board.wrapper.unmount()
    expect(api.whiteboardLibrary.show).toHaveBeenLastCalledWith({ scope: 'personal' })
    explorer.wrapper.unmount()
  })
})
