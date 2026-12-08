import { expect, it } from 'vitest'
import { createFakeWindow } from '../fake-window'
import { setBaseTitle, setTitleProgress } from '../../../src/main/window-title'

it('stellt nach dem Fortschritt den neuesten Titel her, nicht den von vorher (Nachlauf 02)', () => {
  const window = createFakeWindow({ title: 'Nordlicht' })
  setTitleProgress([window], 'Sessions werden beendet …')
  expect(window.title).toBe('Nordlicht – Sessions werden beendet …')
  // Währenddessen wechselt die Zahl „braucht dich“.
  setBaseTitle(window, 'Nordlicht (1)')
  expect(window.title).toBe('Nordlicht (1) – Sessions werden beendet …')
  setTitleProgress([window], undefined)
  expect(window.title).toBe('Nordlicht (1)')
})
