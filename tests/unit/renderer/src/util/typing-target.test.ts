import { describe, expect, it } from 'vitest'
import { isTypingTarget, questionMarkOpens } from '@src/renderer/src/util/typing-target'

describe('isTypingTarget', () => {
  it('erkennt Eingabefelder und bearbeitbare Elemente', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) expect(isTypingTarget({ tagName: tag })).toBe(true)
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget({})).toBe(false)
  })
})

describe('wann `?` die Übersicht öffnet (hotkeys-anzeigen/04)', () => {
  const element = (tag: string, attributes: Record<string, string> = {}): HTMLElement => {
    const one = document.body.appendChild(document.createElement(tag))
    for (const [name, value] of Object.entries(attributes)) one.setAttribute(name, value)
    return one
  }

  it('im Raster, auf einer Kachel, einem Knopf oder ohne Fokus (body)', () => {
    expect(questionMarkOpens(element('article', { tabindex: '0' }))).toBe(true)
    expect(questionMarkOpens(element('button'))).toBe(true)
    expect(questionMarkOpens(document.body)).toBe(true)
    expect(questionMarkOpens(null)).toBe(true)
  })

  it('nicht in einem Textfeld, einer Auswahl oder einem mehrzeiligen Feld: dort ist `?` ein Zeichen', () => {
    expect(questionMarkOpens(element('input'))).toBe(false)
    expect(questionMarkOpens(element('select'))).toBe(false)
    expect(questionMarkOpens(element('textarea'))).toBe(false)
  })

  it('nicht im Terminal: Die Textarea von xterm.js gibt `?` an claude', () => {
    expect(questionMarkOpens(element('textarea', { class: 'xterm-helper-textarea' }))).toBe(false)
  })

  it('nicht im Editor: CodeMirror tippt in ein bearbeitbares Element', () => {
    const editor = element('div', { contenteditable: 'true', class: 'cm-content' })
    expect(questionMarkOpens(editor)).toBe(false)
  })

  it('nicht auf einer Fläche, die Tasten in den Vorab-Puffer eines Terminals schreibt (`data-takes-typing`)', () => {
    expect(questionMarkOpens(element('div', { tabindex: '-1', 'data-takes-typing': '' }))).toBe(false)
  })

  it('ein Ziel, das kein Element ist (das Fenster), zählt wie kein Fokus', () => {
    expect(questionMarkOpens(window)).toBe(true)
  })
})
