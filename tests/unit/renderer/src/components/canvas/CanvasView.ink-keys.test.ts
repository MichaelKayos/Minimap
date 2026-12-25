import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import { HASH, press, SAVE_DELAY_MS, useCanvasView } from './CanvasView.testutil'

// Striche mit der Tastatur wählen, bewegen und entfernen (whiteboard-canvas/03, Kriterium 1).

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

const board = (minimap?: Record<string, unknown>) =>
  JSON.stringify({
    nodes: [{ id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: 'Eins' }],
    edges: [],
    ...(minimap ? { metadata: { minimap } } : {})
  })

/** Was zuletzt geschrieben wurde, so weit die Fälle es lesen. */
type Written = {
  nodes: Record<string, unknown>[]
  metadata: { minimap: { strokes?: { id: string; points: number[] }[] } }
}

const strokes = [
  { id: 's1', tool: 'pen', points: [0, 100, 100, 120], color: '#ff747d', width: 4 },
  { id: 's2', tool: 'marker', points: [0, 200, 100, 200], fremd: 1 }
]

async function openBoard(text = board({ version: 1, strokes })) {
  const save = vi.fn((_: { text: string }) => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' }))
  const mounted = mountWithApp(CanvasView, {
    props: { path: 'zeichnen.canvas', scope: 'project', active: true, name: 'Skizze', headingId: 'kopf' },
    api: { canvas: { save } },
    attach: true
  })
  boards.push(mounted.wrapper)
  mounted.api.emit('whiteboardLibrary.update', {
    scope: 'project',
    path: 'zeichnen.canvas',
    state: { kind: 'text', text, hash: HASH }
  })
  await flushPromises()
  const { wrapper } = mounted
  const button = (label: string) => wrapper.findAll('button').find((b) => b.attributes('aria-label') === label)!
  const written = () => {
    const last = save.mock.calls.at(-1)?.[0]
    return last ? (JSON.parse(last.text) as Written) : undefined
  }
  const choices = () => wrapper.findAll('.stroke-choice')
  return { wrapper, save, button, written, choices }
}

/** Taste am Element mit Fokus. */
const pressFocused = async (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  document.activeElement!.dispatchEvent(event)
  await flushPromises()
  return event
}

/** Das Werkzeug „Verschieben“ mit dem gewählten Strich `at`. */
async function chosen(at: number) {
  const app = await openBoard()
  press('m')
  await flushPromises()
  ;(app.choices()[at]!.element as unknown as HTMLElement).focus()
  await pressFocused('Enter')
  return app
}

const pressed = ({ choices }: Awaited<ReturnType<typeof openBoard>>) =>
  choices().map((choice) => choice.attributes('aria-pressed'))

describe('Striche mit der Tastatur', () => {
  it('nur im Werkzeug „Verschieben“ sind Striche mit Tab erreichbar, jeder mit Namen; Tab bleibt frei', async () => {
    const app = await openBoard()
    expect(app.choices()).toHaveLength(0)
    press('m')
    await flushPromises()
    expect(app.choices().map((choice) => [choice.attributes('tabindex'), choice.attributes('aria-label')])).toEqual([
      ['0', 'Strich 1 von 2 · Stift'],
      ['0', 'Strich 2 von 2 · Textmarker']
    ])
    expect(pressed(app)).toEqual(['false', 'false'])
    ;(app.choices()[0]!.element as unknown as HTMLElement).focus()
    expect((await pressFocused('Tab')).defaultPrevented).toBe(false)
    press('e')
    await flushPromises()
    expect(app.choices()).toHaveLength(0)
  })

  it('Enter und Leertaste wählen und lösen; Escape hebt erst die Wahl auf, dann den Zeichenmodus', async () => {
    const app = await chosen(0)
    expect(pressed(app)).toEqual(['true', 'false'])
    expect(app.choices()[0]!.classes()).toContain('chosen')
    await pressFocused(' ')
    expect(pressed(app)).toEqual(['false', 'false'])
    await pressFocused(' ')
    await pressFocused('Escape')
    expect(pressed(app)).toEqual(['false', 'false'])
    await pressFocused('Escape')
    expect(app.choices()).toHaveLength(0)
  })

  it('Pfeiltasten bewegen den gewählten Strich um 10, mit Umschalt um 1, je Taste ein Schritt', async () => {
    vi.useFakeTimers()
    const { written, choices } = await chosen(1)
    await pressFocused('ArrowRight')
    await pressFocused('ArrowDown', { shiftKey: true })
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes).toEqual([strokes[0], { ...strokes[1], points: [10, 201, 110, 201] }])
    expect(document.activeElement).toBe(choices()[1]!.element)
    await pressFocused('z', { ctrlKey: true })
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes?.[1]?.points).toEqual([10, 200, 110, 200])
  })

  it('ohne Wahl bewegt und löscht keine Taste einen Strich', async () => {
    vi.useFakeTimers()
    const { save } = await openBoard()
    press('m')
    press('ArrowRight')
    press('Delete')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
  })

  it('Entf löscht den gewählten Strich; der Fokus geht auf den nächsten, und nichts ist gewählt', async () => {
    vi.useFakeTimers()
    const app = await chosen(0)
    await pressFocused('Delete')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(app.written()?.metadata.minimap.strokes?.map(({ id }) => id)).toEqual(['s2'])
    expect(pressed(app)).toEqual(['false'])
    expect(document.activeElement).toBe(app.choices()[0]!.element)
  })
})
