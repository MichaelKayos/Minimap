import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { PREVIEW_TEXT_BYTES } from '@src/shared/explorer'
import { app } from '@src/shared/contract/app'
import { canvas } from '@src/shared/contract/canvas'
import { preview } from '@src/shared/contract/preview'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Vorschau', () => {
  it('Vorschau und Canvas tragen bei Bildern die Adresse, keine Bytes', () => {
    const old = { kind: 'image', mimeType: 'image/png', data: new Uint8Array() }
    const current = { kind: 'image', url: 'minimap-image://bild/' }
    const slot = 'p1'
    const path = 'bild.png'
    for (const [image, expected] of [
      [old, false],
      [current, true]
    ] as const) {
      expect(accepts(preview.update.value, { slot, path, preview: image })).toBe(expected)
      expect(accepts(canvas.files.value, { slot, files: { [path]: { path, preview: image } } })).toBe(expected)
    }
  })

  it('nimmt lokale Entwürfe nur mit gültigem Markdown-Pfad, Revision und begrenztem Text an', () => {
    const draft = { text: 'Text', baseHash: 'h1' }
    const change = { path: 'docs/Entwurf.MD', expected: null, draft }
    const input = preview.writeMarkdownDraft.input
    expect(accepts(input, change)).toBe(true)
    for (const path of ['../Plan.md', '/Plan.md', 'Plan.txt', ''])
      expect(accepts(input, { ...change, path })).toBe(false)
    expect(accepts(input, { ...change, expected: 3 })).toBe(false)
    expect(accepts(input, { ...change, draft: { ...draft, text: 'a'.repeat(2 * PREVIEW_TEXT_BYTES + 1) } })).toBe(false)
  })

  it('prüft fünf MiB ASCII gemeinsam am Speicher-, Entwurfs- und Versionsvertrag', () => {
    const path = 'Plan.md'
    const text = 'a'.repeat(5 * PREVIEW_TEXT_BYTES)
    expect(accepts(preview.save.input, { path, text, expectedHash: 'h', overwrite: false })).toBe(false)
    expect(accepts(preview.writeMarkdownDraft.input, { path, expected: null, draft: { text, baseHash: 'h' } })).toBe(
      false
    )
    expect(accepts(preview.markdownHistory.input, { action: 'name', name: 'Probe', path, text })).toBe(false)
  })

  it('nimmt als Slot nur eine Feld-ID (app-rahmen/46)', () => {
    expect(accepts(preview.show.input, { slot: 'p1', path: 'a.txt' })).toBe(true)
    expect(accepts(preview.show.input, { slot: 'p123456789' })).toBe(true)
    for (const slot of ['primary', 'secondary', 'p0', 'p', 'P1', 'p1x', 'p1234567890', '', 3]) {
      expect(accepts(preview.show.input, { slot, path: 'a.txt' })).toBe(false)
    }
    expect(accepts(preview.show.input, { slot: 'p1', path: 3 })).toBe(false)
  })

  it('Canvas: dieselbe Prüfung für Anzeige, Dateiknoten und Ereignis', () => {
    expect(accepts(canvas.show.input, { slot: 'p2', path: 'a.canvas' })).toBe(true)
    expect(accepts(canvas.show.input, { slot: 'secondary', path: 'a.canvas' })).toBe(false)
    expect(accepts(canvas.watchFiles.input, { slot: 'p2', canvasPath: 'a.canvas', files: [] })).toBe(true)
    expect(accepts(canvas.watchFiles.input, { slot: '../p2', canvasPath: 'a.canvas', files: [] })).toBe(false)
  })

  it('nimmt zum Speichern Pfad, Text, Stand und Überschreiben', () => {
    const save = (input: Record<string, unknown>) =>
      accepts(preview.save.input, { path: 'a.txt', text: 'neu', expectedHash: 'abc', overwrite: false, ...input })
    expect(save({})).toBe(true)
    // `null`: Die Datei sollte fehlen.
    expect(save({ expectedHash: null })).toBe(true)
    expect(save({ path: '' })).toBe(false)
    expect(save({ expectedHash: undefined })).toBe(false)
    expect(save({ overwrite: 'ja' })).toBe(false)
    expect(save({ text: 3 })).toBe(false)
    // Etwas zu groß sagt der Hauptprozess selbst; nur weit darüber ist die Seite kaputt.
    expect(save({ text: 'x'.repeat(PREVIEW_TEXT_BYTES + 1) })).toBe(true)
    expect(save({ text: 'x'.repeat(2 * PREVIEW_TEXT_BYTES + 1) })).toBe(false)
  })

  it('reicht bei HTML die Adresse des Rahmens und „zu groß zum Rendern“ durch', () => {
    const text = { kind: 'text', text: '<p>', truncated: false, hash: 'abc' }
    const update = (shown: Record<string, unknown>) =>
      v.safeParse(preview.update.value, { slot: 'p1', path: 'a.html', preview: shown })
    const framed = update({ ...text, frameUrl: `minimap-preview://${'a'.repeat(64)}/?v=1` })
    expect(framed.success && framed.output.preview).toHaveProperty(
      'frameUrl',
      `minimap-preview://${'a'.repeat(64)}/?v=1`
    )
    const large = update({ ...text, truncated: true, tooLargeToRender: true })
    expect(large.success && large.output.preview).toHaveProperty('tooLargeToRender', true)
    expect(update({ ...text, frameUrl: 3 }).success).toBe(false)
    expect(update(text).success).toBe(true)
  })

  it('meldet einen Link aus dem Rahmen als Anfrage mit Hälfte, Datei und Adresse (html-vorschau 4.3)', () => {
    const request = { slot: 'p2', path: 'docs/Seite.html', address: 'https://example.com/' }
    expect(accepts(preview.linkRequested.value, request)).toBe(true)
    expect(accepts(preview.linkRequested.value, { ...request, slot: 'third' })).toBe(false)
    expect(accepts(preview.linkRequested.value, { ...request, address: 3 })).toBe(false)
  })
})

describe('Vertrag Verlassen', () => {
  it('nimmt die Antwort auf die Frage, ob das Fenster schließen darf', () => {
    expect(accepts(app.answerLeave.input, { requestId: 3, allowed: true })).toBe(true)
    expect(accepts(app.answerLeave.input, { requestId: 3, allowed: 'ja' })).toBe(false)
    expect(accepts(app.answerLeave.input, { requestId: 1.5, allowed: false })).toBe(false)
    expect(accepts(app.focusWindow.input, undefined)).toBe(true)
    expect(accepts(app.openExternal.input, { url: 'https://example.com/' })).toBe(true)
    expect(accepts(app.openExternal.input, { url: 'x'.repeat(2001) })).toBe(false)
    expect(accepts(app.openExternal.input, 'https://example.com/')).toBe(false)
  })

  it('nimmt beim Beenden der App nur eine der drei Antworten (app-rahmen/27)', () => {
    for (const choice of ['keep', 'stop', 'cancel']) {
      expect(accepts(app.answerQuit.input, { requestId: 2, choice })).toBe(true)
    }
    expect(accepts(app.answerQuit.input, { requestId: 2, choice: 'quit' })).toBe(false)
    expect(accepts(app.answerQuit.input, { requestId: 2, choice: true })).toBe(false)
  })
})
