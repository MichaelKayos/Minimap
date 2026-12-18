import { describe, expect, it } from 'vitest'
import {
  CODE_LINE_HEIGHT,
  CODE_PADDING_LEFT,
  CODE_PADDING_TOP,
  caretLeft,
  lineTop,
  jumpDue,
  jumpScroll,
  jumpStillDue,
  jumpViewChange,
  placementOf,
  scrollFor
} from '@src/renderer/src/preview/line-target'

const text = 'eins\nzwei\ndrei\n'

describe('placementOf', () => {
  it('setzt die Marke an den Anfang der Zeile', () => {
    expect(placementOf(text, { line: 1 })).toEqual({ offset: 0, line: 1, column: 1 })
    expect(placementOf(text, { line: 2 })).toEqual({ offset: 5, line: 2, column: 1 })
    expect(placementOf(text, { line: 3 })).toEqual({ offset: 10, line: 3, column: 1 })
  })

  it('setzt die Marke an die Spalte, ab 1 gezählt', () => {
    expect(placementOf(text, { line: 2, column: 3 })).toEqual({ offset: 7, line: 2, column: 3 })
  })

  it('geht bei einer Zeile hinter dem Ende zur letzten nummerierten Zeile', () => {
    expect(placementOf(text, { line: 99 })).toEqual({ offset: 10, line: 3, column: 1 })
    expect(placementOf('eins\nzwei', { line: 5 })).toEqual({ offset: 5, line: 2, column: 1 })
  })

  it('bleibt bei einer Spalte hinter dem Ende in ihrer Zeile', () => {
    expect(placementOf(text, { line: 1, column: 40 })).toEqual({ offset: 4, line: 1, column: 5 })
    expect(placementOf('eins', { line: 1, column: 40 })).toEqual({ offset: 4, line: 1, column: 5 })
  })

  it('nimmt Zeile und Spalte 0 als 1', () => {
    expect(placementOf(text, { line: 0, column: 0 })).toEqual({ offset: 0, line: 1, column: 1 })
  })

  it('springt in einer leeren Datei an den Anfang', () => {
    expect(placementOf('', { line: 42, column: 7 })).toEqual({ offset: 0, line: 1, column: 1 })
  })
})

describe('lineTop und caretLeft', () => {
  it('rechnet mit Polster und Höhe der Zeile', () => {
    expect(lineTop(1)).toBe(CODE_PADDING_TOP)
    expect(lineTop(42)).toBe(CODE_PADDING_TOP + 41 * CODE_LINE_HEIGHT)
    expect(caretLeft(1, 7)).toBe(CODE_PADDING_LEFT)
    expect(caretLeft(7, 7)).toBe(CODE_PADDING_LEFT + 42)
  })
})

describe('scrollFor', () => {
  const viewport = { width: 600, height: 400, scrollLeft: 0, covered: 50 }

  it('stellt die Zeile ins obere Drittel', () => {
    const { top } = scrollFor(1000, undefined, viewport)
    expect(top).toBe(900)
    expect(1000 - top).toBeLessThan(viewport.height / 3)
  })

  it('rollt nahe am Anfang nicht über den Anfang hinaus', () => {
    expect(scrollFor(34, undefined, viewport).top).toBe(0)
  })

  it('geht ohne Spalte nach links an den Anfang der Zeile', () => {
    expect(scrollFor(0, undefined, { ...viewport, scrollLeft: 300 }).left).toBe(0)
  })

  it('lässt waagerecht stehen, wenn die Spalte zu sehen ist', () => {
    expect(scrollFor(0, 200, { ...viewport, scrollLeft: 100 }).left).toBe(100)
  })

  it('rollt waagerecht, bis eine verdeckte Spalte zu sehen ist', () => {
    const right = scrollFor(0, 1200, viewport).left
    expect(1200).toBeGreaterThanOrEqual(right + viewport.covered)
    expect(1200).toBeLessThan(right + viewport.width)
    const left = scrollFor(0, 120, { ...viewport, scrollLeft: 500 }).left
    expect(120).toBeGreaterThanOrEqual(left + viewport.covered)
  })
})

describe('jumpScroll', () => {
  // Der Ausschnitt ab (100|20), schon 300 px gerollt; das Textfeld 50 px rechts neben den Zeilennummern.
  const scroller = { top: 100, left: 20, scrollTop: 300, scrollLeft: 0, width: 600, height: 400 }
  const field = { top: -188, left: 70 }

  it('rechnet die Zeile vom Textfeld in den Inhalt des Ausschnitts und stellt sie ins obere Drittel', () => {
    // Das Textfeld beginnt im Inhalt bei 12, die Zeile 1000 darunter: 1012 − 400 / 4.
    expect(jumpScroll({ top: 1000, left: undefined }, field, scroller)).toEqual({ top: 912, left: 0 })
  })

  it('nimmt die Zeilennummern links als verdeckt und rollt waagerecht nur, bis die Spalte zu sehen ist', () => {
    expect(jumpScroll({ top: 0, left: 100 }, field, scroller).left).toBe(0)
    const { left } = jumpScroll({ top: 0, left: 1200 }, field, scroller)
    expect(50 + 1200).toBeGreaterThanOrEqual(left + 50)
    expect(50 + 1200).toBeLessThan(left + 600)
  })
})

describe('Sprung zur Zeile oder Überschrift: was er umschaltet und wann er dran ist (infrastructure/27)', () => {
  const read = { isMarkdown: true, isHtml: false, asMarkdown: true, markdownSource: false, paged: undefined }
  const source = { ...read, asMarkdown: false, markdownSource: true }

  it('eine Zeile zeigt gelesenes Markdown als Quelltext; ein Link in derselben Datei zählt dann im Verlauf', () => {
    expect(jumpViewChange({ line: 3, endLine: 3 }, read)).toEqual({ mode: 'source', remember: false })
    expect(jumpViewChange({ line: 3, endLine: 3, withinDocument: true }, read)).toEqual({
      mode: 'source',
      remember: true
    })
    expect(jumpViewChange({ line: 3, endLine: 3, withinDocument: true }, source)).toEqual({ remember: false })
  })

  it('ohne Zeilenbereich oder in einem großen Dokument schaltet eine Zeile nichts um', () => {
    expect(jumpViewChange({ line: 3 }, read)).toEqual({ remember: false })
    expect(jumpViewChange({ line: 3, endLine: 3 }, { ...read, paged: 'large' })).toEqual({ remember: false })
  })

  it('eine Zeile zeigt HTML als Code', () => {
    const html = { isMarkdown: false, isHtml: true, asMarkdown: false, markdownSource: false, paged: undefined }
    expect(jumpViewChange({ line: 2, endLine: 2 }, html)).toEqual({ showSource: true, remember: false })
  })

  it('eine Überschrift zeigt Markdown gelesen; mit Zeilenbereich gilt die Zeile, wie vorher nacheinander', () => {
    expect(jumpViewChange({ line: 1, heading: 'plan' }, source)).toEqual({ mode: 'read', remember: false })
    expect(jumpViewChange({ line: 1, heading: 'plan' }, read)).toEqual({ remember: false })
    expect(jumpViewChange({ line: 1, endLine: 1, heading: 'plan', withinDocument: true }, source)).toEqual({
      mode: 'source',
      remember: true
    })
    expect(jumpViewChange({ line: 1, endLine: 1, heading: 'plan' }, read)).toEqual({ mode: 'source', remember: false })
  })

  it('dran ist ein Sprung zu dieser Datei mit Vorschau; nach dem Umschalten nur, solange er gilt', () => {
    const target = { path: 'Plan.md', line: 1 }
    expect(jumpDue(target, 'Plan.md', true)).toBe(true)
    expect(jumpDue(target, 'Plan.md', false)).toBe(false)
    expect(jumpDue(target, 'Anders.md', true)).toBe(false)
    expect(jumpDue(undefined, 'Plan.md', true)).toBe(false)
    expect(jumpStillDue(target, target, { asMarkdown: true, pending: true })).toBe(true)
    expect(jumpStillDue(target, { ...target }, { asMarkdown: true, pending: false })).toBe(false)
    const heading = { line: 1, heading: 'plan' }
    expect(jumpStillDue(heading, heading, { asMarkdown: true, pending: true })).toBe(false)
    expect(jumpStillDue(heading, heading, { asMarkdown: false, pending: true })).toBe(true)
  })
})
