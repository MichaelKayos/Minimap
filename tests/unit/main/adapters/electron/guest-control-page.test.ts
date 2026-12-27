// @vitest-environment happy-dom
/**
 * Die festen Seitenfunktionen des Prüftabs (agent-driven-interactions/62) in einem nachgebauten DOM: Text nur in
 * einfache Felder, nie in Kennwort-, Zahlungs- oder Geheimnisfelder; eine Option nur, wenn genau eine so heißt.
 */
import { describe, expect, it } from 'vitest'
import { FILL, SELECT } from '@src/main/adapters/electron/guest-control'

type PageFunction = (this: Element, value: string) => boolean
// Die Seitenfunktion so, wie CDP sie mit `Runtime.callFunctionOn` aufruft: als Ausdruck, `this` ist der Knoten.
const pageFunction = (source: string) => new Function(`return (${source})`)() as PageFunction

function mount(html: string): Element {
  document.body.innerHTML = html
  const element = document.body.firstElementChild!
  // happy-dom rechnet kein Layout; sichtbar ist hier, was im Dokument hängt.
  Object.defineProperty(element, 'checkVisibility', { value: () => true })
  return element
}

describe('Seitenfunktionen des Prüftabs', () => {
  const fill = pageFunction(FILL)
  const select = pageFunction(SELECT)

  it.each([
    ['<input type="text" name="vorname">', true],
    ['<input type="search" aria-label="Suche">', true],
    ['<textarea name="notiz"></textarea>', true],
    ['<input type="password" name="kennwort">', false],
    ['<input type="text" name="password">', false],
    ['<input type="text" autocomplete="cc-number" name="nummer">', false],
    ['<input type="text" name="api_key">', false],
    ['<input type="email" name="mail">', false],
    ['<input type="text" name="vorname" disabled>', false],
    ['<input type="text" name="vorname" readonly>', false],
    ['<select><option>A</option></select>', false]
  ])('Text in %s → %s', (html, typed) => {
    const field = mount(html)
    expect(fill.call(field, 'Ada')).toBe(typed)
    if (!typed && 'value' in field) expect(field.value).not.toBe('Ada')
  })

  it('Auswahl: eindeutig, mehrdeutig, gesperrt, fehlend, Mehrfachauswahl', () => {
    const list = mount(
      '<select><option>Deutschland</option><option>Österreich</option><option>Schweiz</option><option> Schweiz </option><option disabled>Italien</option></select>'
    ) as HTMLSelectElement
    expect(select.call(list, 'Österreich')).toBe(true)
    expect(list.value).toBe('Österreich')
    expect(select.call(list, 'Schweiz')).toBe(false)
    expect(select.call(list, 'Italien')).toBe(false)
    expect(select.call(list, 'Frankreich')).toBe(false)
    expect(list.value).toBe('Österreich')
    const many = mount('<select multiple><option>A</option></select>')
    expect(select.call(many, 'A')).toBe(false)
    expect(select.call(mount('<input type="text">'), 'A')).toBe(false)
  })
})
