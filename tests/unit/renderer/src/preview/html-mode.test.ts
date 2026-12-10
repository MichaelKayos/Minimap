import { describe, expect, it } from 'vitest'
import type { FilePreview } from '../../../../../src/shared/explorer'
import { htmlModeOf } from '../../../../../src/renderer/src/preview/html-mode'

const text = (fields: Partial<Extract<FilePreview, { kind: 'text' }>> = {}): FilePreview => ({
  kind: 'text',
  text: '<p>Hallo</p>',
  truncated: false,
  hash: 'h1',
  ...fields
})

describe('htmlModeOf', () => {
  it('zeigt den Rahmen, wenn es eine Adresse gibt', () => {
    expect(htmlModeOf(text({ frameUrl: 'u' }), false)).toEqual({ show: 'frame', url: 'u' })
  })

  it('zeigt den Rahmen auch, wenn der Text nur der Anfang ist (zwischen 1 und 20 MB)', () => {
    expect(htmlModeOf(text({ frameUrl: 'u', truncated: true }), false)).toEqual({ show: 'frame', url: 'u' })
  })

  it('zeigt den Quelltext, wenn er gewählt ist', () => {
    expect(htmlModeOf(text({ frameUrl: 'u' }), true)).toEqual({ show: 'source' })
  })

  it('sagt „zu groß“, wenn die Datei für den Rahmen zu groß ist', () => {
    expect(htmlModeOf(text({ truncated: true, tooLargeToRender: true }), false)).toEqual({ show: 'too-large' })
  })

  it('zeigt den Quelltext einer zu großen Datei, wenn er gewählt ist', () => {
    expect(htmlModeOf(text({ truncated: true, tooLargeToRender: true }), true)).toEqual({ show: 'source' })
  })

  it('zeigt den Quelltext, solange es keine Adresse gibt', () => {
    expect(htmlModeOf(text(), false)).toEqual({ show: 'source' })
  })

  it.each<FilePreview | undefined>([
    undefined,
    { kind: 'image', mimeType: 'image/png', data: new Uint8Array() },
    { kind: 'none' },
    { kind: 'unavailable', reason: 'missing' }
  ])('zeigt ohne Text den Quelltext (%o)', (preview) => {
    expect(htmlModeOf(preview, false)).toEqual({ show: 'source' })
  })
})
