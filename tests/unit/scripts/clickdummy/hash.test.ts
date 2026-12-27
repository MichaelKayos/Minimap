// Die Adresse eines Clickdummys (user-interface/15): `#<zustand>`, Randfälle, `last` für die Lastdaten und `panel` für das
// Panel „Prototyp“, getrennt durch `&`. So springen Reviews und Bildschirmfotos direkt an eine Stelle.
import { describe, expect, it } from 'vitest'
import { readHash, writeHash } from '@clickdummy/hash'

const names = { states: ['liste', 'dialog'], edgeCases: ['leer', 'lange-namen'] }

describe('readHash', () => {
  it('liest Zustand, Randfälle, Lastdaten und Panel in beliebiger Reihenfolge', () => {
    expect(readHash('#panel&lange-namen&dialog&last', names)).toEqual({
      state: 'dialog',
      edgeCases: ['lange-namen'],
      load: true,
      panel: true,
      host: undefined,
      language: undefined
    })
  })

  it('liest System und Sprache aus `host=` und `lang=`, unbekannte Werte nicht', () => {
    expect(readHash('#dialog&host=win32&lang=en', names)).toEqual(
      expect.objectContaining({ state: 'dialog', host: 'win32', language: 'en' })
    )
    expect(readHash('#host=beos&lang=fr', names)).toEqual(
      expect.objectContaining({ host: undefined, language: undefined })
    )
  })

  it('kennt ohne Hash keinen Zustand, keinen Randfall und weder Last noch Panel', () => {
    expect(readHash('', names)).toEqual({
      state: undefined,
      edgeCases: [],
      load: false,
      panel: false,
      host: undefined,
      language: undefined
    })
  })

  it('übergeht unbekannte Teile und nimmt den ersten bekannten Zustand', () => {
    expect(readHash('#gibt-es-nicht&liste&dialog', names)).toEqual(
      expect.objectContaining({ state: 'liste', edgeCases: [] })
    )
  })

  it('ordnet Randfälle wie angemeldet, auch wenn der Hash sie anders nennt', () => {
    expect(readHash('#lange-namen&leer', names).edgeCases).toEqual(['leer', 'lange-namen'])
  })

  it('liest kodierte Namen', () => {
    expect(readHash('#gr%C3%B6%C3%9Fe', { states: ['größe'], edgeCases: [] }).state).toBe('größe')
  })
})

describe('writeHash', () => {
  it('schreibt Zustand, Randfälle, Lastdaten und Panel in fester Reihenfolge', () => {
    expect(writeHash({ state: 'dialog', edgeCases: ['leer'], load: true, panel: true })).toBe('#dialog&leer&last&panel')
  })

  it('schreibt System und Sprache nach den Randfällen', () => {
    expect(
      writeHash({ state: 'dialog', edgeCases: ['leer'], load: false, panel: true, host: 'linux', language: 'en' })
    ).toBe('#dialog&leer&host=linux&lang=en&panel')
  })

  it('schreibt nichts für einen leeren Stand', () => {
    expect(writeHash({ state: undefined, edgeCases: [], load: false, panel: false })).toBe('')
  })

  it('kodiert Namen und liest sie unverändert zurück', () => {
    const view = {
      state: 'größe',
      edgeCases: [],
      load: false,
      panel: true,
      host: 'darwin' as const,
      language: undefined
    }
    expect(readHash(writeHash(view), { states: ['größe'], edgeCases: [] })).toEqual(view)
  })
})
