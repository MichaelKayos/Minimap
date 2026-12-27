// Was eine Taste außer den Bewegungen im Datei-Baum tut (infrastructure/24): vorher ein `switch` in FileExplorer.vue.
import { describe, expect, it } from 'vitest'
import { treeKey } from '@src/renderer/src/explorer/explorer-keys'

const state = { repeat: false, shiftKey: false, typing: false, selected: false }

describe('treeKey', () => {
  it('öffnet mit Leertaste und Enter, schluckt sie aber beim Wiederholen', () => {
    expect(treeKey(' ', state)).toBe('open')
    expect(treeKey('Enter', state)).toBe('open')
    expect(treeKey('Enter', { ...state, repeat: true })).toBe('used')
    expect(treeKey(' ', { ...state, repeat: true })).toBe('used')
  })

  it('springt mit der Leertaste, solange getippt wird', () => {
    expect(treeKey(' ', { ...state, typing: true, repeat: true })).toBe('jump')
  })

  it('zeigt das Menü mit der Kontextmenütaste und Umschalt+F10, F10 allein gehört anderen', () => {
    expect(treeKey('ContextMenu', state)).toBe('menu')
    expect(treeKey('F10', { ...state, shiftKey: true })).toBe('menu')
    expect(treeKey('F10', state)).toBe('none')
  })

  it('leert mit Escape nur eine Auswahl, die es gibt', () => {
    expect(treeKey('Escape', { ...state, selected: true })).toBe('clear')
    expect(treeKey('Escape', state)).toBe('none')
  })

  it('springt bei einem Zeichen zum Eintrag mit dem Anfang, nicht bei / ? oder anderen Tasten', () => {
    expect(treeKey('a', state)).toBe('jump')
    expect(treeKey('/', state)).toBe('none')
    expect(treeKey('?', state)).toBe('none')
    expect(treeKey('Tab', state)).toBe('none')
  })
})
