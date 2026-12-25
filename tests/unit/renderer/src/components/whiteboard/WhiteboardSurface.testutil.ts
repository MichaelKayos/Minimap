import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import { mountWithApp, type MountOptions } from '@tests/unit/mount'
import type { Component } from 'vue'
import type { Language } from '@src/shared/i18n'
import WhiteboardHost from '@src/renderer/src/components/whiteboard/WhiteboardHost.vue'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import type { WhiteboardSave } from '@src/shared/whiteboard/saved'
import type { Tool } from '@src/renderer/src/whiteboard/tools'

/** Das eingeschaltete Whiteboard über einem Fenster im Raster. */
export function mountWhiteboard(tool: Tool = 'pen', language: Language = 'de', api?: MountOptions<Component>['api']) {
  // happy-dom kennt die Zeigerbindung nicht an jedem Element.
  HTMLElement.prototype.setPointerCapture ??= () => {}
  const { wrapper, api: app } = mountWithApp(WhiteboardHost, { attach: true, language, ...(api && { api }) })
  const store = useWhiteboardStore()
  store.toggle()
  store.tool = tool
  const surface = wrapper.get<HTMLElement>('section')
  const button = (name: string) => wrapper.get<HTMLElement>(`button[aria-label="${name}"]`)
  /** Zieht mit der linken Maustaste über die Punkte. */
  async function drag(...points: [number, number][]): Promise<void> {
    const [first, ...rest] = points
    await surface.trigger('pointerdown', { button: 0, clientX: first![0], clientY: first![1] })
    for (const [clientX, clientY] of rest) await surface.trigger('pointermove', { clientX, clientY })
    await surface.trigger('pointerup')
  }
  const strokes = (): string[] => wrapper.findAll('.strokes path').map((path) => path.attributes('d') ?? '')
  const press = async (key: string, more: KeyboardEventInit = {}): Promise<void> => {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))
    await wrapper.vm.$nextTick()
  }
  return { wrapper, api: app, store, view: useViewStore(), surface, button, drag, strokes, press }
}

/** Das Whiteboard mit geöffnetem Ordner und dem Speichern `answers`: je Aufruf eine Antwort, die letzte bleibt. */
export async function mountInFolder(more: Record<string, unknown> = {}) {
  const saves: WhiteboardSave[] = []
  const answers: unknown[] = []
  const api = {
    app: { environment: () => Promise.resolve({ name: 'Nordlicht', path: '/p/Nordlicht' }) },
    whiteboards: {
      list: () => Promise.resolve({ files: [], unreadable: [] }),
      listProject: () => Promise.resolve({ files: [], unreadable: [] }),
      save: (request: WhiteboardSave) => {
        saves.push(request)
        const answer = answers.length > 1 ? answers.shift() : answers[0]
        return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)
      },
      ...more
    }
  } as unknown as MountOptions<Component>['api']
  const board = mountWhiteboard('pen', 'de', api)
  await useEnvironmentStore().load()
  await flushPromises()
  const editing = useEditingStore()
  editing.follow()
  let requests = 0
  return {
    ...board,
    saves,
    answers,
    editing,
    saveButton: () => board.wrapper.findAll('.tools button').find((one) => one.text() === 'Speichern')!,
    /** Der Hauptprozess fragt, ob das Fenster schließen darf; die Antwort kommt, sobald sie feststeht. */
    leaveWindow: () => {
      const requestId = ++requests
      board.api.emit('app.leaveRequested', requestId)
      const calls = vi.mocked(board.api.app.answerLeave).mock.calls
      return () => calls.filter(([given]) => given.requestId === requestId).map(([given]) => given.allowed)
    },
    /** Beantwortet die offene Rückfrage. */
    answer: async (id: string) => {
      editing.asking!.resolve(id)
      await flushPromises()
    }
  }
}
