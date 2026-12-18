import { describe, expect, it } from 'vitest'
import { leftCollapsed, notesPlacement, studioFoldsLeft } from '@src/renderer/src/frame/studio-layout'

describe('Aufteilung im Studio (design-studio/16, N6)', () => {
  it('klappt die linke Seitenleiste nur im Studio und unter 1440 px ein', () => {
    expect(studioFoldsLeft(true, 1280)).toBe(true)
    expect(studioFoldsLeft(true, 1439)).toBe(true)
    expect(studioFoldsLeft(true, 1440)).toBe(false)
    expect(studioFoldsLeft(false, 1280)).toBe(false)
  })

  it('nimmt im Studio die eigene Wahl des Aufenthalts, sonst die Einstellung', () => {
    expect(leftCollapsed(false, true, undefined)).toBe(true)
    expect(leftCollapsed(true, true, false)).toBe(false)
    expect(leftCollapsed(false, false, true)).toBe(false)
    expect(leftCollapsed(true, false, undefined)).toBe(true)
  })
})

describe('Spalte der Rückmeldungen (design-studio/15, N6)', () => {
  const room = (windowWidth: number, rightOpen = true) => ({ windowWidth, leftWidth: 0, rightWidth: 380, rightOpen })

  it('steht bei 1280 px als Spalte neben Seite (600) und Chat (380)', () => {
    expect(notesPlacement(room(1280))).toBe('column')
  })

  it('teilt sich bei 1030 px die rechte Leiste mit dem Chat; die Seite wird nie verdeckt', () => {
    expect(notesPlacement(room(1030))).toBe('sidebar')
  })

  it('bleibt Spalte, wenn die rechte Leiste zu ist, und rechnet eine offene linke Leiste mit', () => {
    expect(notesPlacement(room(1030, false))).toBe('column')
    expect(notesPlacement({ ...room(1280), leftWidth: 252 })).toBe('sidebar')
  })
})
