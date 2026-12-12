import { describe, expect, it } from 'vitest'
import { nativeStore, saveNative } from '@src/main/sessions/native-store'

describe('Lokaler nativer Verlauf', () => {
  it('beginnt nur bei fehlender Datei leer', () => {
    expect(nativeStore({ readChecked: () => ({ ok: true, value: undefined }) })).toEqual({ value: [] })
  })
  it.each(['unsupported-version', 'corrupt'] as const)('schützt die Datei bei %s', (reason) => {
    expect(nativeStore({ readChecked: () => ({ ok: false, reason }) })).toEqual({ reason })
  })
  it('weist spätere Verlaufsversionen und beschädigte Inhalte getrennt ab', () => {
    const read = (value: unknown) => nativeStore({ readChecked: () => ({ ok: true, value }) })
    expect(read({ format: 2 })).toEqual({ reason: 'unsupported-version' })
    expect(read({ format: 1, entries: [{}] })).toEqual({ reason: 'corrupt' })
    expect(read({ format: 1, entries: [] })).toEqual({ value: [] })
  })
  it('meldet nicht lesbare oder nicht beschreibbare Dateien', () => {
    const fail = () => {
      throw Error('EACCES')
    }
    expect(nativeStore({ readChecked: fail })).toEqual({ reason: 'storage' })
    expect(saveNative({ update: fail }, [])).toEqual({ reason: 'storage' })
    expect(saveNative({ update: () => {} }, [])).toEqual({ reason: 'unsupported-version' })
  })
})
