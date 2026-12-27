import { describe, expect, it } from 'vitest'
import type { FilePreview } from '@src/shared/explorer'
import {
  canOpenExternally,
  canvasBannerKey,
  clampSelection,
  htmlFor,
  isCanvasUsable,
  isImageShown,
  isMarkdownName,
  isOwnUpdate,
  previewNames,
  isRenderPending,
  isTruncated,
  lineNumbers,
  megabytes,
  nothingOf,
  renderJobOf,
  savesOnRequest,
  shownText,
  showsCanvas,
  showsModeSwitch
} from '@src/renderer/src/preview/file-view'

const texts = {
  imageTooLarge: (size: string) => `Bild über ${size}`,
  htmlTooLarge: (size: string) => `Seite über ${size}`,
  missing: 'weg',
  outside: 'draußen',
  unreadable: 'unlesbar',
  imageBroken: 'kaputt'
}
const text = (value: string, truncated = false): FilePreview => ({ kind: 'text', text: value, truncated, hash: 'h' })
const nothing = (
  preview: FilePreview | undefined,
  extra: { editable?: boolean; imageBroken?: boolean; htmlTooLarge?: boolean } = {}
) => nothingOf({ preview, editable: false, imageBroken: false, imageLimit: 5 * 1024 * 1024, texts, ...extra })

describe('megabytes', () => {
  it('rechnet Byte in MB', () => {
    expect(megabytes(5 * 1024 * 1024)).toBe('5 MB')
    expect(megabytes(1.5 * 1024 * 1024)).toBe('1.5 MB')
  })
})

describe('nothingOf', () => {
  it('hat bei Text und Bild nichts zu sagen', () => {
    expect(nothing(undefined)).toBeUndefined()
    expect(nothing(text('x'))).toBeUndefined()
    expect(nothing({ kind: 'image', url: 'minimap-image://bild/' })).toBeUndefined()
  })

  it('nennt den Grund einer fehlenden Datei', () => {
    expect(nothing({ kind: 'unavailable', reason: 'missing' })).toEqual({ reason: 'weg' })
    expect(nothing({ kind: 'unavailable', reason: 'outside' })).toEqual({ reason: 'draußen' })
    expect(nothing({ kind: 'unavailable', reason: 'unreadable' })).toEqual({ reason: 'unlesbar' })
  })

  it('sagt bei „keine Vorschau“ nur bei einem zu großen Bild warum', () => {
    expect(nothing({ kind: 'none' })).toEqual({ reason: '' })
    expect(nothing({ kind: 'none', tooLarge: true })).toEqual({ reason: 'Bild über 5 MB' })
  })

  it('meldet ein Bild, das sich nicht laden ließ', () => {
    expect(nothing({ kind: 'image', url: 'minimap-image://bild/' }, { imageBroken: true })).toEqual({
      reason: 'kaputt'
    })
  })

  it('nennt bei einer zu großen HTML-Datei die Grenze des Rahmens', () => {
    expect(nothing(text('<p>', true), { htmlTooLarge: true })).toEqual({ reason: 'Seite über 20 MB' })
  })

  it('zeigt im Editor nie „keine Vorschau“', () => {
    expect(nothing({ kind: 'unavailable', reason: 'missing' }, { editable: true })).toBeUndefined()
  })
})

describe('Ansicht der Datei', () => {
  it('bietet das Standardprogramm für alles an, was es gibt', () => {
    expect(canOpenExternally(undefined)).toBe(true)
    expect(canOpenExternally({ kind: 'none' })).toBe(true)
    expect(canOpenExternally({ kind: 'unavailable', reason: 'missing' })).toBe(false)
  })

  it('zeigt ein Bild nur, wenn es nicht im Editor steht', () => {
    const image: FilePreview = { kind: 'image', url: 'minimap-image://bild/' }
    expect(isImageShown(image, false)).toBe(true)
    expect(isImageShown(image, true)).toBe(false)
    expect(isImageShown(text('x'), false)).toBe(false)
  })

  it('erkennt abgeschnittenen Text', () => {
    expect(isTruncated(text('x', true))).toBe(true)
    expect(isTruncated(text('x'))).toBe(false)
    expect(isTruncated({ kind: 'none' })).toBe(false)
    expect(isTruncated(undefined)).toBe(false)
  })

  it('zeigt im Editor den Entwurf, sonst den Text der Datei', () => {
    expect(shownText(true, 'entwurf', text('datei'))).toBe('entwurf')
    expect(shownText(false, 'entwurf', text('datei'))).toBe('datei')
    expect(shownText(false, 'entwurf', { kind: 'none' })).toBeUndefined()
    expect(shownText(false, 'entwurf', undefined)).toBeUndefined()
  })
})

describe('Canvas', () => {
  it('ist brauchbar beim Laden, Bearbeiten und Lesen', () => {
    for (const mode of ['loading', 'edit', 'readOnly'] as const) expect(isCanvasUsable(mode)).toBe(true)
    for (const mode of ['invalidAtStart', 'tooLarge'] as const) expect(isCanvasUsable(mode)).toBe(false)
  })

  it('steht nur an Stelle des Textes, wenn sie brauchbar ist und nicht der Quelltext gewählt ist', () => {
    expect(showsCanvas(true, false, 'edit')).toBe(true)
    expect(showsCanvas(true, true, 'edit')).toBe(false)
    expect(showsCanvas(true, false, 'tooLarge')).toBe(false)
    expect(showsCanvas(false, false, 'edit')).toBe(false)
  })

  it('hat einen Hinweis, wenn sie ihre Datei nicht darstellt', () => {
    expect(canvasBannerKey(true, false, 'invalidAtStart')).toBe('invalidAtStart')
    expect(canvasBannerKey(true, false, 'tooLarge')).toBe('tooLarge')
    expect(canvasBannerKey(true, false, 'edit')).toBeUndefined()
    expect(canvasBannerKey(true, true, 'tooLarge')).toBeUndefined()
    expect(canvasBannerKey(false, false, 'tooLarge')).toBeUndefined()
  })
})

describe('showsModeSwitch', () => {
  const base = { rendersText: false, hasText: false, isCanvas: false, canvasUsable: false }
  it('gibt es bei Markdown mit Text und bei einer brauchbaren Canvas', () => {
    expect(showsModeSwitch({ ...base, rendersText: true, hasText: true })).toBe(true)
    expect(showsModeSwitch({ ...base, isCanvas: true, canvasUsable: true })).toBe(true)
  })

  it('fehlt sonst', () => {
    expect(showsModeSwitch({ ...base, rendersText: true })).toBe(false)
    expect(showsModeSwitch({ ...base, hasText: true })).toBe(false)
    expect(showsModeSwitch({ ...base, isCanvas: true })).toBe(false)
  })
})

describe('lineNumbers', () => {
  it('zählt Zeile für Zeile, ohne Nummer für eine leere Zeile am Ende', () => {
    expect(lineNumbers('a\nb\nc')).toBe('1\n2\n3')
    expect(lineNumbers('a\nb\n')).toBe('1\n2')
  })

  it('ist leer ohne Text', () => {
    expect(lineNumbers(undefined)).toBe('')
    expect(lineNumbers('')).toBe('')
  })
})

describe('renderJobOf', () => {
  it('stellt Markdown dar und gibt den Dateinamen für den Code mit', () => {
    expect(renderJobOf({ profile: 'file', text: '# x', asMarkdown: true, fileName: 'a.md', uiLanguage: 'de' })).toEqual(
      {
        kind: 'markdown',
        profile: 'file',
        text: '# x',
        uiLanguage: 'de'
      }
    )
    expect(renderJobOf({ profile: 'file', text: 'a', asMarkdown: false, fileName: 'a.ts', uiLanguage: 'de' })).toEqual({
      kind: 'code',
      text: 'a',
      fileName: 'a.ts'
    })
  })

  it('hat keinen Auftrag ohne Text', () => {
    expect(
      renderJobOf({ profile: 'file', text: undefined, asMarkdown: true, fileName: 'a.md', uiLanguage: 'de' })
    ).toBeUndefined()
    expect(renderJobOf({ profile: 'file', text: '', asMarkdown: false, fileName: 'a.ts', uiLanguage: 'de' })).toEqual({
      kind: 'code',
      text: '',
      fileName: 'a.ts'
    })
  })
})

describe('isMarkdownName', () => {
  it.each(['README.md', 'Notiz.MD', 'a.markdown', '.md'])('erkennt %s', (name) => {
    expect(isMarkdownName(name)).toBe(true)
  })

  it.each(['md', 'a.mdx', 'a.md.txt', 'notiz.txt'])('lässt %s als Code oder Text', (name) => {
    expect(isMarkdownName(name)).toBe(false)
  })
})

describe('Ergebnis der Darstellung', () => {
  const code = { kind: 'code', text: 'a', fileName: 'a.ts' } as const
  it('gilt nur für einen Auftrag derselben Art', () => {
    expect(htmlFor({ kind: 'code', html: '<b>' }, code)).toBe('<b>')
    expect(htmlFor({ kind: 'markdown', html: '<b>' }, code)).toBeUndefined()
    expect(htmlFor(undefined, code)).toBeUndefined()
    expect(htmlFor({ kind: 'code', html: '<b>' }, undefined)).toBeUndefined()
  })

  it('steht aus, bis ein Ergebnis der Art da ist', () => {
    expect(isRenderPending(undefined, code)).toBe(true)
    expect(isRenderPending({ kind: 'markdown' }, code)).toBe(true)
    expect(isRenderPending({ kind: 'code' }, code)).toBe(false)
    expect(isRenderPending(undefined, undefined)).toBe(false)
  })
})

describe('clampSelection', () => {
  it('lässt die Auswahl, wenn der Text lang genug ist', () => {
    expect(clampSelection({ start: 20, end: 25 }, 100)).toEqual({ start: 20, end: 25 })
  })

  it('rückt sie ans Ende, wenn der Text kürzer wurde', () => {
    expect(clampSelection({ start: 20, end: 25 }, 4)).toEqual({ start: 4, end: 4 })
    expect(clampSelection({ start: 2, end: 25 }, 10)).toEqual({ start: 2, end: 10 })
  })
})

describe('isOwnUpdate und savesOnRequest', () => {
  it('nimmt nur Stände der eigenen Hälfte und Datei', () => {
    const own = { pane: 'p1', path: 'a.txt' }
    expect(isOwnUpdate({ slot: 'p1', path: 'a.txt' }, own)).toBe(true)
    expect(isOwnUpdate({ slot: 'p2', path: 'a.txt' }, own)).toBe(false)
    expect(isOwnUpdate({ slot: 'p1', path: 'b.txt' }, own)).toBe(false)
  })

  it('speichert auf Cmd+S nur aktiv und bearbeitbar', () => {
    expect(savesOnRequest(true, true)).toBe(true)
    expect(savesOnRequest(false, true)).toBe(false)
    expect(savesOnRequest(true, false)).toBe(false)
  })
})

describe('previewNames (infrastructure/27)', () => {
  it('nennt Datei und Pfad, unsichere Zeichen stehen als „�“ da', () => {
    expect(previewNames('docs/Plan\u202e.md')).toEqual({
      name: 'Plan\u202e.md',
      label: 'Plan\ufffd.md',
      pathLabel: 'docs/Plan\ufffd.md'
    })
  })
})
