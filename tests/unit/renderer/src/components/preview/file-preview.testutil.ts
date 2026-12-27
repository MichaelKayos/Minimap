import { EditorView } from '@codemirror/view'
/**
 * Gemeinsames für die Tests von `FilePreview.vue`: eine Vorschau als Text
 * und das Öffnen der Ansicht mit ihrer ersten Vorschau. Den Arbeits-Thread
 * als Fake (`file-preview-worker.testutil.ts`) meldet jede Testdatei selbst an.
 */
import { flushPromises } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import { afterEach, vi } from 'vitest'
import type { FakeApi, FakeApiOverrides } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import type { FilePreview as Preview } from '@src/shared/explorer'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { worker } from './file-preview-worker.testutil'

// Eine offene Ansicht hört auf Tasten des Fensters: Jeder Test räumt seine weg.
const views: { unmount(): void }[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
  worker.html = undefined
  vi.useRealTimers()
})

export const text = (value: string, hash = 'h1', truncated = false): Preview => ({
  kind: 'text',
  text: value,
  truncated,
  hash
})

interface Options {
  /** Fertige Fake-API (etwa mit Antworten für Nutzer-Erweiterungen) oder Vorgaben für eine neue. */
  api?: FakeApi | FakeApiOverrides
  path?: string
  props?: Record<string, unknown>
  attach?: boolean
  pinia?: Pinia
}

export async function open(
  preview: Preview,
  { path = 'docs/notiz.txt', props = {}, attach = false, pinia, api }: Options = {}
) {
  const mounted = mountWithApp(FilePreview, {
    props: { path, pane: 'p1', ...props },
    stubs: { CanvasView: true, MarkdownView: true },
    attach,
    ...(api ? { api } : {}),
    ...(pinia ? { pinia } : {})
  })
  views.push(mounted.wrapper)
  const slot = (props['pane'] as string | undefined) ?? 'p1'
  const send = async (next: Preview) => {
    mounted.api.emit('preview.update', { slot, path, preview: next })
    await flushPromises()
  }
  await send(preview)
  const area = () => mounted.wrapper.get('textarea').element as HTMLTextAreaElement
  return { ...mounted, send, area }
}

/** Wartet auf den dynamisch geladenen Markdown-Editor. */
export async function sourceEditor(wrapper: { get(selector: string): { element: Element } }) {
  return vi.waitFor(
    () => {
      const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)
      if (!view) throw new Error('Editor lädt')
      return view
    },
    { timeout: 10000 }
  )
}
