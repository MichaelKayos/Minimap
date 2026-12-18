import { describe, expect, it } from 'vitest'
import { documentLink, linkMode, headingFor } from '@src/renderer/src/preview/document-link'

describe('Lokale Dokumentlinks (dateien/59)', () => {
  it('löst relative Ziele vom Dokument aus auf, auch mit Leerzeichen, Ordnern und Bereichen', () => {
    const source = 'docs/Plan.md'
    expect(documentLink(source, '../src/Datei%20A.ts#L42-L60')).toEqual({
      path: 'src/Datei A.ts',
      target: { line: 42, endLine: 60 }
    })
    expect(documentLink(source, '#Ziel')).toEqual({ path: source, target: { line: 1, heading: 'Ziel' } })
    expect(documentLink(source, 'A.md#Gr%C3%BC%C3%9Fe')).toEqual({
      path: 'docs/A.md',
      target: { line: 1, heading: 'Grüße' }
    })
    expect(documentLink(source, './adr/')).toEqual({ path: 'docs/adr' })
    expect(documentLink(source, '../')).toEqual({ path: '' })
  })
  it('lehnt Auswege, defekte Kodierung und fremde Protokolle ab', () => {
    for (const address of [
      '../../x',
      '%2e%2e/%2E%2E/y',
      '/tmp/x',
      'file:///x',
      '%2F%2Fhost/a',
      'C:/x',
      '%xx',
      'a#L42-L2'
    ])
      expect(documentLink('docs/Plan.md', address)).toBeUndefined()
  })
  it('öffnet bei der mittleren Taste im Hintergrund und mit Strg oder Cmd daneben', () => {
    expect(linkMode({ button: 0, ctrlKey: false, metaKey: false })).toBe('here')
    expect(linkMode({ button: 0, ctrlKey: true, metaKey: false })).toBe('beside')
    expect(linkMode({ button: 0, ctrlKey: false, metaKey: true })).toBe('beside')
    expect(linkMode({ button: 1, ctrlKey: false, metaKey: false })).toBe('background')
  })
})

it('findet die zweite gleichnamige Überschrift mit Umlauten', () => {
  const article = document.createElement('article')
  article.innerHTML = '<h2>Grüße, Welt!</h2><h2>Grüße, Welt!</h2>'
  expect(headingFor(article, 'grüße-welt-1')).toBe(article.lastElementChild)
})
