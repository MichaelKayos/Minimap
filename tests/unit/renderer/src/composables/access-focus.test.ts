/** Wohin der Fokus geht, wenn sein Knopf mit Karte oder Eintrag verschwindet (agenten-zugriff/17). */
import { afterEach, expect, it } from 'vitest'
import { endButtonNear, focusAfterAccess } from '@src/renderer/src/composables/access-focus'

afterEach(() => document.body.replaceChildren())

function page(html: string): void {
  document.body.innerHTML = html
}

it('der Reihe nach: nächste Karte, Wort in der Statusleiste, Überschrift der Hauptansicht', () => {
  page(
    '<main><h1 tabindex="-1">Sessions</h1></main><div data-access-status><button>Codex liest mit</button></div>' +
      '<section data-access-request tabindex="-1"></section>'
  )
  focusAfterAccess()
  expect(document.activeElement?.hasAttribute('data-access-request')).toBe(true)
  ;(document.activeElement as HTMLElement).blur()
  document.querySelector('[data-access-request]')!.remove()
  focusAfterAccess()
  expect(document.activeElement?.textContent).toBe('Codex liest mit')
  ;(document.activeElement as HTMLElement).blur()
  document.querySelector('[data-access-status]')!.remove()
  focusAfterAccess()
  expect(document.activeElement?.tagName).toBe('H1')
})

it('liegt der Fokus noch auf etwas, bleibt er dort', () => {
  page('<input id="feld"><section data-access-request tabindex="-1"></section>')
  document.getElementById('feld')!.focus()
  focusAfterAccess()
  expect(document.activeElement?.id).toBe('feld')
})

it('zuerst das Nächstliegende: der Knopf an derselben Stelle der Liste, sonst der letzte', () => {
  page(
    '<section data-access-request tabindex="-1"></section><div id="liste"><ul data-access-list>' +
      '<li><button>Beenden a</button></li><li><button>Beenden b</button></li></ul></div>'
  )
  const list = document.getElementById('liste')
  expect(endButtonNear(list, 1)?.textContent).toBe('Beenden b')
  expect(endButtonNear(list, 5)?.textContent).toBe('Beenden b')
  expect(endButtonNear(null, 0)).toBeUndefined()
  focusAfterAccess(endButtonNear(list, 0))
  expect(document.activeElement?.textContent).toBe('Beenden a')
})
