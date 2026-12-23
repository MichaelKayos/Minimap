import { describe, expect, it } from 'vitest'
import {
  FORMAT,
  boundedFileLosses,
  lossesOf,
  readDocument,
  readEnvironment,
  writeEnvironment
} from '@src/main/adapters/app-data/interaction-records'

const ID = 'i0123456789abcdef0123456789abcdef'

describe('interaction-records', () => {
  it('eine neuere Fassung bleibt unberührt, ein Nicht-Objekt gilt als leer', () => {
    expect(readDocument({ format: FORMAT + 1 })).toBe('newer')
    expect(readDocument('kaputt')).toEqual({ environments: {}, fileLosses: [] })
  })

  it('ein Eintrag ohne Listen für Stände und Aufträge kommt in die Quarantäne', () => {
    const document = readDocument({
      format: FORMAT,
      environments: { '/env': { interactions: { [ID]: { revisions: 'nein', outbox: [] } } } }
    })
    if (document === 'newer') throw new Error('unerwartet')
    const state = readEnvironment(document, '/env', 5)
    expect(state.records.size).toBe(0)
    expect(state.quarantine).toEqual([{ kind: 'interaction', key: ID, at: 5, data: { revisions: 'nein', outbox: [] } }])
  })

  it('eine Quarantäne, die keine Liste ist, fällt weg; ungültige Einträge darin auch', () => {
    const document = readDocument({
      format: FORMAT,
      environments: {
        '/a': { quarantine: 'x' },
        '/b': { quarantine: [{ kind: 'job', key: 'k', at: 1 }, { kind: 'unbekannt' }] }
      }
    })
    if (document === 'newer') throw new Error('unerwartet')
    expect(readEnvironment(document, '/a', 0).quarantine).toEqual([])
    expect(readEnvironment(document, '/b', 0).quarantine).toEqual([{ kind: 'job', key: 'k', at: 1 }])
  })

  it('Interaktionen, die kein Objekt sind, und fremde Umgebungen', () => {
    const document = readDocument({ format: FORMAT, environments: { '/env': { interactions: [1] } } })
    if (document === 'newer') throw new Error('unerwartet')
    expect(readEnvironment(document, '/env', 2).quarantine).toEqual([
      { kind: 'interaction', key: '', at: 2, data: [1] }
    ])
    expect(readEnvironment(document, 'toString', 2)).toEqual({ records: new Map(), quarantine: [] })
  })

  it('Verluste der Datei zuerst, Schreiben begrenzt', () => {
    const document = { environments: {}, fileLosses: [1] }
    const state = { records: new Map(), quarantine: [{ kind: 'job' as const, key: 'k', at: 2, data: 0 }] }
    expect(lossesOf(document, state)).toEqual([
      { kind: 'file', key: '', at: 1 },
      { kind: 'job', key: 'k', at: 2 }
    ])
    expect(writeEnvironment(state)).toEqual({ interactions: {}, quarantine: state.quarantine })
    expect(boundedFileLosses(Array.from({ length: 30 }, (_, i) => i))).toHaveLength(20)
  })
})
