import { afterEach, describe, expect, it } from 'vitest'
import { trapTab } from '@src/renderer/src/menus/focus-trap'

function popup(html: string): HTMLElement {
  const element = document.createElement('div')
  element.tabIndex = -1
  element.innerHTML = html
  document.body.append(element)
  return element
}

function tab(container: HTMLElement | undefined, shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true })
  trapTab(container, event)
  return event
}

afterEach(() => document.body.replaceChildren())

describe('trapTab: Tab bleibt im Popup (infrastructure/24)', () => {
  it('vom letzten Ziel zum ersten und mit Umschalt zurück; gesperrte Knöpfe zählen nicht', () => {
    const box = popup('<button id="a">A</button><button id="b">B</button><button disabled>C</button>')
    box.querySelector<HTMLElement>('#b')!.focus()
    expect(tab(box).defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('a')
    expect(tab(box, true).defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('b')
  })

  it('dazwischen geht Tab seinen Weg; vom Popup selbst an den Rand in Richtung', () => {
    const box = popup('<button id="a">A</button><button id="b">B</button>')
    box.querySelector<HTMLElement>('#a')!.focus()
    expect(tab(box).defaultPrevented).toBe(false)
    box.focus()
    tab(box, true)
    expect(document.activeElement?.id).toBe('b')
  })

  it('ohne Ziel bleibt der Fokus, wo er ist', () => {
    expect(tab(popup('<p>leer</p>')).defaultPrevented).toBe(true)
  })
})
