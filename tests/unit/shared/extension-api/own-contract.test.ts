/**
 * Der eigene Vertrag einer Nutzer-Erweiterung `ext.<id>.*` (erweiterungen/12, Q20): Einträge mit Schemas nach
 * Standard Schema (Valibot), Kanalnamen und die Prüfung eines Werts ohne Ausnahme.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { channelOf, checked, extChannel } from '@src/shared/extension-api/own-contract'

describe('Eigener Vertrag ext.<id>.* (erweiterungen/12, Q20)', () => {
  it('prüft einen Wert mit dem Schema der Erweiterung, ohne Ausnahme', async () => {
    const schema = v.object({ count: v.number() })
    expect(await checked(schema, { count: 2 })).toEqual({ value: { count: 2 } })
    expect(await checked(schema, { count: 'zwei' })).toBeUndefined()
    expect(
      await checked({ '~standard': { version: 1, vendor: 'x', validate: () => Promise.reject(new Error('x')) } }, 1)
    ).toBeUndefined()
  })

  it('ein Kanal heißt ext.<id>.<name> und lässt sich zurücklesen; alles andere ist kein Kanal einer Erweiterung', () => {
    expect(extChannel('zaehler', 'zaehlen')).toBe('ext.zaehler.zaehlen')
    expect(channelOf('ext.zaehler.zaehlen')).toEqual({ id: 'zaehler', name: 'zaehlen' })
    for (const wrong of ['zaehler.zaehlen', 'ext.Zaehler.x', 'ext.zaehler', 'ext.zaehler.a.b', 'ext..x'])
      expect(channelOf(wrong), wrong).toBeUndefined()
  })
})
