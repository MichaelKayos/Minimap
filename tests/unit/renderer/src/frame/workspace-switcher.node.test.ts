import { describe, expect, it } from 'vitest'
import { panes } from '@src/renderer/src/frame/layout'
import { fromStored } from '@src/renderer/src/frame/layout-memory'
import { pickerPosition, rowMenuEntry, switcherKey, workspaceShapes } from '@src/renderer/src/frame/workspace-switcher'

describe('Workspace-Umschalter (app-rahmen/60)', () => {
  const groups = [0, 0, 1, 2, 2]

  it('springt gruppenweise und gibt am Listenanfang den Fokus der Suche', () => {
    expect(switcherKey({ key: 'ArrowDown', altKey: true }, 1, groups)).toBe(2)
    expect(switcherKey({ key: 'ArrowUp', altKey: true }, 4, groups)).toBe(2)
    expect(switcherKey({ key: 'ArrowUp', altKey: false }, 0, groups)).toBe('search')
    expect(switcherKey({ key: 'End', altKey: false }, 1, groups)).toBe(4)
    expect(switcherKey({ key: 'Enter', altKey: false }, -1, groups)).toBe('choose')
  })

  it('verankert rechtsbündig und hält den Umschalter im kleinen Fenster', () => {
    const anchor = { left: 740, right: 900, top: 52, bottom: 86 }
    expect(pickerPosition(anchor, 'end', { width: 390, height: 550 }, { width: 940, height: 560 })).toEqual({
      left: 510,
      top: 8
    })
  })

  it('bietet die fünf Vorlagenformen an und behält die Teilung von Groß links', () => {
    expect(workspaceShapes.map(({ layout }) => panes(fromStored(layout, 1, (content) => content)!).length)).toEqual([
      1, 2, 2, 3, 4
    ])
    expect(workspaceShapes[3]?.layout.root).toMatchObject({ direction: 'row', shares: [58, 42] })
  })
})

describe('rowMenuEntry: welche Zeile ein Menü hat (infrastructure/27)', () => {
  it('eine Vorlage, gespeicherte oder ungespeicherte Ansicht, nie die Arbeitsanordnung', () => {
    expect(rowMenuEntry({ key: 'd', id: 'd1', name: 'Entwurf', manage: 'draft' })).toEqual({
      id: 'd1',
      name: 'Entwurf',
      kind: 'draft'
    })
    expect(rowMenuEntry({ key: 'v', id: 'v1', name: 'Plan', manage: 'view' })).toEqual({
      id: 'v1',
      name: 'Plan',
      kind: 'view'
    })
    expect(rowMenuEntry({ key: 'v', id: 'v1', name: 'Plan' })).toBeUndefined()
    expect(rowMenuEntry({ key: 'n', id: null, name: 'Neu', manage: 'preset' })).toBeUndefined()
  })
})
