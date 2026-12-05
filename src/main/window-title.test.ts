import { expect, it } from 'vitest'
import { setBaseTitle, setTitleProgress, type TitledWindow } from './window-title'

function fakeWindow(title: string): TitledWindow & { title: string } {
  return {
    title,
    getTitle() { return this.title },
    setTitle(next) { this.title = next },
    isDestroyed: () => false
  }
}

it('stellt nach dem Fortschritt den neuesten Titel her, nicht den von vorher (Nachlauf 02)', () => {
  const window = fakeWindow('Nordlicht')
  setTitleProgress([window], 'Sessions werden beendet …')
  expect(window.title).toBe('Nordlicht – Sessions werden beendet …')
  // Währenddessen wechselt die Zahl „braucht dich“.
  setBaseTitle(window, 'Nordlicht (1)')
  expect(window.title).toBe('Nordlicht (1) – Sessions werden beendet …')
  setTitleProgress([window], undefined)
  expect(window.title).toBe('Nordlicht (1)')
})
