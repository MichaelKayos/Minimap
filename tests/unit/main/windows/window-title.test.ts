import { beforeEach, expect, it } from 'vitest'
import { createFakeWindow } from '../../fake-window'
import { createWindowTitles, type WindowTitles } from '../../../../src/main/windows/window-title'

/** Je Fall neue Titel: Sie gehören zu den Fenstern des Zusammenbaus, nicht zum Modul (technik/170). */
let titles: WindowTitles
beforeEach(() => {
  titles = createWindowTitles()
})
const setBaseTitle: WindowTitles['setBaseTitle'] = (...args) => titles.setBaseTitle(...args)
const setTitleProgress: WindowTitles['setTitleProgress'] = (...args) => titles.setTitleProgress(...args)
const forgetTitle: WindowTitles['forgetTitle'] = (...args) => titles.forgetTitle(...args)

it('stellt nach dem Fortschritt den neuesten Titel her, nicht den von vorher (Nachlauf 02)', () => {
  const window = createFakeWindow({ title: 'Nordlicht' })
  const id = window.webContents.id
  setTitleProgress(id, window, 'Sessions werden beendet …')
  expect(window.title).toBe('Nordlicht – Sessions werden beendet …')
  // Währenddessen wechselt die Zahl „braucht dich“.
  setBaseTitle(id, window, 'Nordlicht (1)')
  expect(window.title).toBe('Nordlicht (1) – Sessions werden beendet …')
  setTitleProgress(id, window, undefined)
  expect(window.title).toBe('Nordlicht (1)')
})

it('gilt nach der id der Seite, nicht nach dem Objekt des Fensters (technik/118)', () => {
  const window = createFakeWindow({ title: 'Nordlicht' })
  const id = window.webContents.id
  setBaseTitle(id, window, 'Nordlicht (2)')
  // Eine andere Hülle um dasselbe Fenster, wie sie ein anderes Backend je Aufruf liefern könnte.
  const wrapper = {
    getTitle: () => window.title,
    setTitle: (title: string) => window.setTitle(title),
    isDestroyed: () => false
  }
  setTitleProgress(id, wrapper, 'Beenden …')
  expect(window.title).toBe('Nordlicht (2) – Beenden …')
})

it('vergisst beide Teile, wenn das Fenster zu ist', () => {
  const window = createFakeWindow({ title: 'Alt' })
  const id = window.webContents.id
  setBaseTitle(id, window, 'Nordlicht')
  setTitleProgress(id, window, 'Beenden …')
  forgetTitle(id)
  // Ohne gemerkten Teil gilt der Titel von jetzt als der eigentliche, ohne Fortschritt.
  window.title = 'Neu'
  setBaseTitle(id, window, 'Neu')
  expect(window.title).toBe('Neu')
})
