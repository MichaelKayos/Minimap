// Esc schließt nur das oberste Overlay (technik/137): für jede Paarung aus Dialog,
// Menü und Suche, über der Leseansicht. Echte Komponenten im selben Dokument und
// mit derselben Pinia; Esc wie im Browser: `keydown` am Fokus, steigt bis zum
// Fenster, und ist es nicht behandelt, `cancel` am obersten `<dialog>`.
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../../builders'
import { createFakeApi, type FakeApi } from '../../../../fake-api'
import { mountWithApp } from '../../../../mount'
import ContextMenu from '../../../../../../src/renderer/src/components/frame/ContextMenu.vue'
import FileSearch from '../../../../../../src/renderer/src/components/explorer/FileSearch.vue'
import ReadingView from '../../../../../../src/renderer/src/components/explorer/ReadingView.vue'
import StopQuestionDialog from '../../../../../../src/renderer/src/components/dialogs/StopQuestionDialog.vue'
import { useOverlaysStore } from '../../../../../../src/renderer/src/stores/overlays'

vi.mock('../../../../../../src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: () => undefined, close: () => undefined })
}))

class FakeWorker {
  onmessage: unknown = null
  onerror: unknown = null
  postMessage(): void {}
  terminate(): void {}
}

type Kind = 'Dialog' | 'Menü' | 'Suche'
const kinds: Kind[] = ['Dialog', 'Menü', 'Suche']

interface Layer {
  wrapper: VueWrapper
  /** Wohin Esc geht, wenn diese Ebene oben liegt: das Element mit dem Fokus. */
  target(): Element
  /** Hat sich die Ebene geschlossen (ihr Ereignis gemeldet)? */
  closed(): boolean
}

const mounted: VueWrapper[] = []
let api: FakeApi
let pinia: Pinia

beforeEach(() => {
  vi.stubGlobal('Worker', FakeWorker)
  api = createFakeApi({ sessions: { history: vi.fn().mockResolvedValue([]) } })
})
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.unstubAllGlobals()
})

function mountLayer(kind: Kind | 'Leseansicht'): Layer {
  const options = { api, pinia, attach: true }
  if (kind === 'Leseansicht') {
    const view = mountWithApp(ReadingView, {
      ...options,
      props: { sessionId: 's1', sessions: [session({ id: 's1' })] },
      stubs: { SessionHeader: true, SubagentStrip: true }
    })
    pinia = view.pinia
    return layer(view.wrapper, () => document.body, 'back')
  }
  if (kind === 'Dialog') {
    const question = { requestId: 1, message: 'Session beenden?', detail: 'Sie arbeitet noch.' }
    const { wrapper } = mountWithApp(StopQuestionDialog, { ...options, props: { question } })
    return layer(wrapper, () => wrapper.get('dialog').element, 'answer')
  }
  if (kind === 'Menü') {
    const items = [{ id: 'session-rename' as const, label: 'Umbenennen', run: () => undefined }]
    const { wrapper } = mountWithApp(ContextMenu, { ...options, props: { items, x: 0, y: 0, label: 'Session' } })
    return layer(wrapper, () => wrapper.get('[role="menuitem"]').element, 'close')
  }
  const { wrapper } = mountWithApp(FileSearch, options)
  return layer(wrapper, () => wrapper.get('input').element, 'close')
}

function layer(wrapper: VueWrapper, target: () => Element, event: string): Layer {
  mounted.push(wrapper)
  return { wrapper, target, closed: () => !!wrapper.emitted(event)?.length }
}

/** Esc wie im Browser: am Fokus, und unbehandelt danach `cancel` am obersten modalen Dialog. */
function pressEscape(target: Element): void {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  const dialog = target.closest('dialog')
  if (!event.defaultPrevented && dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
}

describe('Esc schließt nur das oberste Overlay (technik/137)', () => {
  it('ohne Overlay verlässt Esc die Leseansicht', async () => {
    const reading = mountLayer('Leseansicht')
    await flushPromises()
    pressEscape(reading.target())
    expect(reading.closed()).toBe(true)
  })

  const pairs = kinds.flatMap((top) =>
    [undefined, ...kinds.filter((kind) => kind !== top)].map((below) => ({ below, top, under: below ?? 'nichts' }))
  )

  it.each(pairs)('$top über $under über der Leseansicht', async ({ below, top }) => {
    const reading = mountLayer('Leseansicht')
    await flushPromises()
    const lower = below ? mountLayer(below) : undefined
    const upper = mountLayer(top)
    await flushPromises()
    expect(useOverlaysStore(pinia).stack.length).toBe(below ? 2 : 1)

    pressEscape(upper.target())
    await flushPromises()

    expect(upper.closed()).toBe(true)
    expect(lower?.closed() ?? false).toBe(false)
    expect(reading.closed()).toBe(false)
  })
})
