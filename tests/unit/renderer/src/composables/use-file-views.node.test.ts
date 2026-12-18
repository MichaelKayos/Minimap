import { describe, expect, it, vi } from 'vitest'
import { computed, shallowRef } from 'vue'
import { useFileViews } from '@src/renderer/src/composables/use-file-views'
import type { FilePreview } from '@src/shared/explorer'
import type { ReaderSettings } from '@src/shared/settings'

// Der Arbeits-Thread rendert nicht ohne Fenster; die Darstellung hat eigene Tests, die Regeln `fileViewOf`.
vi.mock('@src/renderer/src/composables/use-rendered-preview', () => ({
  useRenderedPreview: () => ({
    html: computed(() => '<p>x</p>'),
    pending: computed(() => false),
    blocks: computed(() => []),
    renderedSource: computed(() => 'x')
  })
}))

const text = (fields: Partial<Extract<FilePreview, { kind: 'text' }>> = {}): FilePreview => ({
  kind: 'text',
  text: '# Titel',
  truncated: false,
  hash: 'h1',
  ...fields
})

function setup(name: string, shown: FilePreview | undefined = text(), editing = true) {
  const preview = shallowRef(shown)
  const views = useFileViews({
    name,
    preview: () => preview.value,
    editing: () => editing,
    draft: () => 'Entwurf',
    mode: 'read',
    notice: () => undefined,
    reader: () => ({ theme: 'paper' }) as unknown as ReaderSettings
  })
  return { views, preview }
}

describe('useFileViews (Zustand der Vorschau einer Datei)', () => {
  it('im Editor der Entwurf; der Umschalter ändert die Darstellung', () => {
    const { views } = setup('Plan.md')
    expect(views.text.value).toBe('Entwurf')
    expect(views.asMarkdown.value).toBe(true)
    views.mode.value = 'source'
    expect(views.asMarkdown.value).toBe(false)
    expect(views.markdownSource.value).toBe(true)
  })

  it('große Markdown-Dateien bekommen keinen ganzen Text', () => {
    expect(setup('Gross.md', text({ markdownMode: 'large' })).views.text.value).toBeUndefined()
  })

  it('Quelltext und Stand der Canvas schalten um', () => {
    const framed = setup('index.html', text({ frameUrl: 'minimap://frame/1' }))
    framed.views.showSource.value = true
    expect(framed.views.frameUrl.value).toBeUndefined()
    const canvas = setup('Board.canvas')
    canvas.views.canvasMode.value = 'tooLarge'
    expect(canvas.views.showCanvas.value).toBe(false)
  })

  it('Aufgaben zählen erst, wenn das Markdown gerendert ist', () => {
    expect(setup('Plan.md').views.taskSource.value).toBe('x')
    expect(setup('main.ts', text()).views.taskSource.value).toBeUndefined()
  })
})
