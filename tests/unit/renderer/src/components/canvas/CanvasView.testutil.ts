import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult, CanvasState } from '@src/shared/canvas/model'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import type { FlowState } from './xyflow-stub.testutil'

// Gemeinsamer Aufbau der Tests von CanvasView (CanvasView*.test.ts); den Platzhalter für Vue Flow baut xyflow-stub.testutil.ts.

/** So lange nach der letzten Änderung wird geschrieben (`canvas/document.ts`). */
export const SAVE_DELAY_MS = 500
export const HASH = 'h1'
export const TEXT = JSON.stringify({
  nodes: [
    { id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: 'Eins' },
    { id: 'b', type: 'text', x: 300, y: 0, width: 100, height: 50, text: 'Zwei' }
  ],
  edges: []
})
const FileSearchStub = defineComponent({
  name: 'FileSearch',
  emits: ['close', 'open'],
  setup:
    (_props, { emit }) =>
    () =>
      h('button', { class: 'pick', onClick: () => emit('open', 'v/Notizen/neu.md') }, 'wählen')
})

/** Jede Ansicht hängt am Fenster (Tasten) und an der Fake-API; keine darf in den nächsten Test hineinwirken. */
const opened: { unmount(): void }[] = []

/** Antwortet auf die Rückfrage der App (`editing.ask`) mit dieser Wahl; gibt die Frage zurück. */
export async function answerAsk(choice: string): Promise<NonNullable<ReturnType<typeof useEditingStore>['asking']>> {
  const editing = useEditingStore()
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  const asked = editing.asking!
  asked.resolve(choice === 'cancel' ? asked.cancelId : choice)
  return asked
}

interface Options {
  path?: string
  pane?: string
  active?: boolean
  text?: string | null
  save?: (input: {
    path: string
    baseHash: string
    text: string
    create?: boolean | undefined
  }) => Promise<CanvasSaveResult>
}

export async function open({ path = 'plan.canvas', pane = 'p1', active = true, text = TEXT, save }: Options = {}) {
  const mounted = mountWithApp(CanvasView, {
    props: { path, pane, active },
    api: { canvas: { save: save ?? (() => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' })) } },
    stubs: { FileSearch: FileSearchStub },
    attach: true
  })
  // `CanvasState` benannt statt `typeof mounted…`: Die Typabfrage auf die lokale Variable lässt
  // die Signatur der exportierten Funktion (inkrementelle Prüfung) endlos rekursieren.
  const update = async (state: CanvasState, slot = pane, from = path): Promise<void> => {
    mounted.api.emit('canvas.update', { slot, path: from, state })
    await flushPromises()
  }
  if (text !== null) await update({ kind: 'text', text, hash: HASH })
  const vueFlow = () => mounted.wrapper.getComponent({ name: 'VueFlow' })
  opened.push(mounted.wrapper)
  return { ...mounted, update, vueFlow }
}

/** Öffnet ein Board des Projekts; `written` liest, was es zuletzt schrieb. */
export async function openBoard(text = TEXT) {
  const save = vi.fn((_: { text: string }) => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' }))
  const mounted = mountWithApp(CanvasView, {
    props: { path: 'plan.canvas', scope: 'project', active: true, name: 'Skizze' },
    api: { canvas: { save } },
    attach: true
  })
  opened.push(mounted.wrapper)
  mounted.api.emit('whiteboardLibrary.update', {
    scope: 'project',
    path: 'plan.canvas',
    state: { kind: 'text', text, hash: HASH }
  })
  await flushPromises()
  const written = () => JSON.parse(save.mock.calls.at(-1)![0].text) as WrittenBoard
  return { ...mounted, save, written, vueFlow: () => mounted.wrapper.getComponent({ name: 'VueFlow' }) }
}

/** Ein geschriebenes Board, so weit die Fälle es lesen. */
interface WrittenBoard {
  nodes: Record<string, unknown>[]
  edges: Record<string, unknown>[]
  metadata?: { minimap: { strokes: Record<string, unknown>[] } }
}

/** Der Text, den die Ansicht zuletzt zum Schreiben gab. */
export function written(api: Awaited<ReturnType<typeof open>>['api']): {
  nodes: { id: string; [k: string]: unknown }[]
  edges: { id: string; [k: string]: unknown }[]
} {
  const calls = api.canvas.save.mock.calls
  return JSON.parse(calls[calls.length - 1]![0].text)
}

export const press = (key: string, init: KeyboardEventInit = {}) =>
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))

/** Setzt Auswahl und Fläche vor jedem Fall zurück und baut danach jede Ansicht ab. */
export function useCanvasView(flow: FlowState): void {
  beforeEach(() => {
    flow.selectedNodes.value = []
    flow.selectedEdges.value = []
    flow.store.dimensions = { width: 0, height: 0 }
    // happy-dom legt nichts aus; die Ansicht gilt als sichtbar, wenn sie Rechtecke hat.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
  })
  afterEach(() => {
    for (const wrapper of opened.splice(0)) wrapper.unmount()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
}
