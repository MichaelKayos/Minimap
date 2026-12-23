import { describe, expect, expectTypeOf, it } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { failedSave, fileViewOf, type ViewMode } from '@src/renderer/src/preview/file-view'
import { isPaneViewMode } from '@src/shared/extension-api/pane-kinds'
import type { FilePreview } from '@src/shared/explorer'
import type { ReaderSettings } from '@src/shared/settings'

const text = (fields: Partial<Extract<FilePreview, { kind: 'text' }>> = {}): FilePreview => ({
  kind: 'text',
  text: '# Titel',
  truncated: false,
  hash: 'h1',
  ...fields
})

function view(name: string, fields: Partial<Parameters<typeof fileViewOf>[0]> = {}) {
  return fileViewOf({
    name,
    preview: text(),
    editing: true,
    mode: 'read',
    showSource: false,
    canvasMode: 'loading',
    ownView: undefined,
    notice: undefined,
    reader: { theme: 'paper' } as unknown as ReaderSettings,
    ...fields
  })
}

describe('fileViewOf: wie die Vorschau eine Datei zeigt (infrastructure/27)', () => {
  it('Markdown: gelesen, umschaltbar; als Quelltext kein Markdown mehr', () => {
    const read = view('Plan.md')
    expect(read).toMatchObject({ isMarkdown: true, asMarkdown: true, markdownSource: false, modeSwitch: true })
    expect(read.readerPresentation).toMatchObject({ 'data-reader-theme': 'paper' })
    const source = view('Plan.md', { mode: 'source' })
    expect(source).toMatchObject({ asMarkdown: false, markdownSource: true, readerPresentation: {} })
    expect(view('Plan.md', { mode: 'split' })).toMatchObject({ asMarkdown: true, markdownSource: true })
  })

  it('große Markdown-Dateien liest es abschnittsweise: immer gelesen, ohne Umschalter', () => {
    const large = view('Gross.md', { preview: text({ markdownMode: 'large' }), mode: 'source' })
    expect(large).toMatchObject({ paged: 'large', asMarkdown: true, markdownSource: false, modeSwitch: false })
  })

  it('HTML im Rahmen, zu groß oder als Quelltext; nur der Quelltext kann gekürzt sein', () => {
    const preview = text({ frameUrl: 'minimap://frame/1', truncated: true })
    expect(view('index.html', { preview })).toMatchObject({
      frameUrl: 'minimap://frame/1',
      truncated: false,
      rendersText: false
    })
    expect(view('index.html', { preview, showSource: true })).toMatchObject({
      frameUrl: undefined,
      truncated: true,
      rendersText: true
    })
    expect(view('index.html', { preview: text({ tooLargeToRender: true }) }).htmlTooLarge).toBe(true)
  })

  it('eine eigene Ansicht (Canvas) bearbeitet nie der Texteditor; ohne brauchbaren Stand der Quelltext mit Hinweis', () => {
    // Die Ansicht bringt ihre Erweiterung mit dem Hinweis aus ihrem Katalog (erweiterungen/08).
    const ownView = { banner: (key: string) => ({ text: `Hinweis ${key}` }) }
    expect(view('Board.canvas', { ownView })).toMatchObject({
      editable: false,
      showCanvas: true,
      canvasBanner: undefined
    })
    expect(view('Board.canvas', { ownView, canvasMode: 'tooLarge' })).toMatchObject({
      showCanvas: false,
      canvasBanner: { text: 'Hinweis tooLarge' }
    })
    expect(view('Board.canvas')).toMatchObject({ isCanvas: false, editable: true })
  })

  it('ohne Text kein Umschalter; der Hinweis zur Änderung von außen als Wort', () => {
    expect(view('Plan.md', { editing: false, preview: { kind: 'image' } as FilePreview }).modeSwitch).toBe(false)
    expect(view('Plan.md', { editing: false }).modeSwitch).toBe(true)
    expect(view('main.ts').noticeText).toBe('')
    expect(view('main.ts', { notice: 'changed' }).noticeText).toBe(m().files.editing.notice.changed)
  })

  it('Code färbt es immer ein, Markdown nur gelesen', () => {
    expect(view('main.ts', { mode: 'source' }).rendersText).toBe(true)
    expect(view('Plan.md', { mode: 'source' }).rendersText).toBe(false)
  })
})

describe('failedSave', () => {
  it('macht aus einem Fehler ein gescheitertes Speichern mit Grund', () => {
    expect(failedSave(new Error('kaputt'))).toEqual({ ok: false, reason: 'failed', message: 'kaputt' })
    expect(failedSave('weg')).toEqual({ ok: false, reason: 'failed', message: 'weg' })
  })
})

/** `PaneViewMode` der API, über die Prüfung `isPaneViewMode` gelesen. */
type PaneViewMode = typeof isPaneViewMode extends ((mode: unknown) => mode is infer M) ? M : never

it('kennt dieselben Stände wie die Ansichten von Nutzer-Erweiterungen (`PaneViewMode`, erweiterungen/24)', () => {
  expectTypeOf<ViewMode>().toEqualTypeOf<PaneViewMode>()
  expect(isPaneViewMode('tooLarge')).toBe(true)
})
