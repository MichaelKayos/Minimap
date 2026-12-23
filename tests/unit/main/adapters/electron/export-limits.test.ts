// I18/B32: Die Darstellung von PDF und PNG hat Grenzen. Eine zu große Seite oder eine PNG-Höhe über der Grenze wird
// nicht still abgeschnitten, sondern ist `too_large`; die Seite lädt aus einer Datei, nicht als `data:`-Adresse.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  MAX_PNG_HEIGHT,
  MAX_RENDER_BYTES,
  pngHeightOf,
  renderableHtml,
  sameFile
} from '@src/main/adapters/electron/export-limits'

describe('Grenzen der Exportdarstellung (I18, B32)', () => {
  it('nimmt HTML bis zur Grenze und weist größeres als too_large ab', () => {
    expect(renderableHtml('<p>klein</p>')).toBe(true)
    expect(renderableHtml('x'.repeat(MAX_RENDER_BYTES + 1))).toEqual({ reason: 'too_large' })
    // Gemessen in UTF-8-Bytes, nicht in Zeichen.
    expect(renderableHtml('ä'.repeat(MAX_RENDER_BYTES / 2 + 1))).toEqual({ reason: 'too_large' })
  })

  it('nennt die Höhe des PNG und weist eine Seite über der Grenze ab, statt sie abzuschneiden', () => {
    expect(pngHeightOf(undefined, 768)).toBe(768)
    expect(pngHeightOf(1200.2, 768)).toBe(1201)
    expect(pngHeightOf(MAX_PNG_HEIGHT, 768)).toBe(MAX_PNG_HEIGHT)
    expect(pngHeightOf(MAX_PNG_HEIGHT + 1, 768)).toEqual({ reason: 'too_large' })
  })

  it('erkennt die geladene Datei an ihrer Adresse, jede andere nicht', () => {
    // Ein Leerzeichen im Pfad: Die Adresse ist kodiert, der Pfad nicht.
    const page = join(tmpdir(), 'minimap export-ab', 'export.html')
    const url = pathToFileURL(page).href
    expect(sameFile(url, page)).toBe(true)
    expect(sameFile(url.replace('export.html', 'anders.html'), page)).toBe(false)
    expect(sameFile('https://example.com/export.html', page)).toBe(false)
    expect(sameFile('data:text/html,x', page)).toBe(false)
  })
})
