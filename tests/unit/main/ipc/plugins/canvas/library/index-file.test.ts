import { describe, expect, it } from 'vitest'
import {
  indexText,
  isNewerIndex,
  parseIndexText,
  PROJECT_INDEX,
  readIndex,
  withBoard
} from '@src/main/ipc/plugins/canvas/library/index-file'

describe('Index der Whiteboards', () => {
  it('liegt im Projekt unter .minimap/whiteboards/', () => {
    expect(PROJECT_INDEX).toBe('.minimap/whiteboards/index.json')
  })

  it('liest Boards, Gruppen und Vorlagen und lässt ungültige Einträge fallen', () => {
    const index = readIndex({
      boards: {
        b1: { path: 'plan.canvas', archived: true, group: 'g1' },
        b2: { path: '' },
        b3: 'kaputt',
        b4: { path: 'ohne.canvas' }
      },
      groups: { g1: { name: 'Produkt' }, g2: { name: 'Unter', parent: 'g1' }, g3: { name: 7 } },
      templates: { t1: { name: 'Retro', path: '.minimap/whiteboards/retro.canvas' }, t2: {} }
    })

    expect([...index.boards]).toEqual([
      ['b1', { path: 'plan.canvas', archived: true, group: 'g1' }],
      ['b4', { path: 'ohne.canvas', archived: false }]
    ])
    expect(index.groups).toEqual([
      { id: 'g1', name: 'Produkt' },
      { id: 'g2', name: 'Unter', parent: 'g1' }
    ])
    expect(index.templates).toEqual([{ id: 't1', name: 'Retro', path: '.minimap/whiteboards/retro.canvas' }])
  })

  it('nimmt eine kaputte Datei oder fremde Form als leeren Index', () => {
    expect(parseIndexText('{ kein json')).toEqual({})
    expect(parseIndexText('[1, 2]')).toEqual({})
    expect(parseIndexText(undefined)).toEqual({})
    expect(readIndex('text')).toEqual({ boards: new Map(), groups: [], templates: [] })
  })

  it('erkennt einen Index einer neueren App', () => {
    expect(isNewerIndex({ version: 2 })).toBe(true)
    expect(isNewerIndex({ version: 1 })).toBe(false)
    expect(isNewerIndex({})).toBe(false)
  })

  it('ändert Metadaten eines Boards und lässt unbekannte Felder stehen', () => {
    const raw = {
      zukunft: { bleibt: true },
      boards: { b1: { path: 'a.canvas', farbe: 'rot' } },
      groups: { g1: { name: 'Produkt' } }
    }

    const archived = withBoard(raw, { id: 'b1', path: 'a.canvas' }, { archived: true })
    expect(archived).toEqual({
      zukunft: { bleibt: true },
      boards: { b1: { archived: true, farbe: 'rot', path: 'a.canvas' } },
      groups: { g1: { name: 'Produkt' } }
    })
    expect(withBoard(archived, { id: 'b1', path: 'a.canvas' }, { archived: false })['boards']).toEqual({
      b1: { farbe: 'rot', path: 'a.canvas' }
    })
  })

  it('findet den Eintrag über den Pfad, wenn die ID der Oberfläche der Pfad ist', () => {
    const raw = { boards: { stabil: { path: 'a.canvas' } } }

    expect(withBoard(raw, { id: 'a.canvas', path: 'a.canvas' }, { archived: true })['boards']).toEqual({
      stabil: { archived: true, path: 'a.canvas' }
    })
  })

  it('schreibt den Text stabil sortiert mit der Fassung', () => {
    const text = indexText({ groups: {}, boards: { z: { path: 'z.canvas' }, a: { path: 'a.canvas' } } })

    expect(text).toBe(
      `${JSON.stringify(
        { boards: { a: { path: 'a.canvas' }, z: { path: 'z.canvas' } }, groups: {}, version: 1 },
        null,
        2
      )}\n`
    )
  })
})
