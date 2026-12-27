import { afterEach, describe, expect, it } from 'vitest'
import { inLeftFrame, sessionSearchTakesKey } from '@src/renderer/src/frame/session-search-key'

// Mit DOM: Die Regeln fragen `closest` am echten Element (infrastructure/27).

afterEach(() => document.body.replaceChildren())

function element(html: string, selector: string): Element {
  document.body.innerHTML = html
  const found = document.querySelector(selector)
  if (!found) throw new Error(selector)
  return found
}

describe('inLeftFrame', () => {
  it('zählt einen Knopf im Ribbon zur Seitenleiste (app-rahmen/65)', () => {
    expect(inLeftFrame(element('<nav id="environment-ribbon"><button>Dateien</button></nav>', 'button'))).toBe(true)
  })

  it('zählt eine Zeile in der Seitenleiste', () => {
    expect(inLeftFrame(element('<aside id="environment-explorer"><li>a</li></aside>', 'li'))).toBe(true)
  })

  it('zählt den Hauptbereich und Ziele ohne Element nicht', () => {
    expect(inLeftFrame(element('<main><input></main>', 'input'))).toBe(false)
    expect(inLeftFrame(null)).toBe(false)
    expect(inLeftFrame(window)).toBe(false)
  })
})

describe('Strg+F öffnet die Suche mit „Sessions“ (suche/07)', () => {
  const opens = (html: string, selector: string, page?: 'board', filterShown = false) =>
    sessionSearchTakesKey(element(html, selector), page, filterShown)

  it('öffnet sie im Hauptbereich und ohne Element', () => {
    expect(opens('<main><button>x</button></main>', 'button')).toBe(true)
    expect(sessionSearchTakesKey(null, undefined, false)).toBe(true)
  })

  it('lässt die Taste im nativen Chat, außer beim Prüfen', () => {
    expect(opens('<div class="native-chat"><textarea></textarea></div>', 'textarea')).toBe(false)
    expect(opens('<div class="native-chat inspecting"><textarea></textarea></div>', 'textarea')).toBe(true)
  })

  it('lässt sie dem Editor und der Suche im Dokument', () => {
    expect(opens('<div class="cm-editor"><div class="cm-content"></div></div>', '.cm-content')).toBe(false)
    expect(opens('<div class="document-find"><input></div>', 'input')).toBe(false)
  })

  it('lässt sie der Vorschau einer Datei in der Ansicht „Datei“, sonst nicht', () => {
    const preview = (profile: string) =>
      `<section class="file-preview"><button>x</button><article data-profile="${profile}"></article></section>`
    expect(opens(preview('file'), 'button')).toBe(false)
    expect(opens(preview('markdown'), 'button')).toBe(true)
  })

  it('gibt sie dem sichtbaren Filter der Seite, außer der Fokus liegt in der Seitenleiste', () => {
    expect(opens('<main><button>x</button></main>', 'button', 'board', true)).toBe(false)
    expect(opens('<main><button>x</button></main>', 'button', 'board', false)).toBe(true)
    expect(opens('<aside id="environment-explorer"><li>a</li></aside>', 'li', 'board', true)).toBe(true)
  })
})
