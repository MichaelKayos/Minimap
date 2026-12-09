import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { explorer } from '../../../../src/shared/contract/explorer'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Explorer', () => {
  it('nimmt nur eine Liste von Ordnern als Text', () => {
    expect(accepts(explorer.showFolders.input, ['', 'src'])).toBe(true)
    expect(accepts(explorer.showFolders.input, ['src', 3])).toBe(false)
    expect(accepts(explorer.showFolders.input, 'src')).toBe(false)
  })

  it('verlangt für das Menü einen Pfad und ob Einfügen geht', () => {
    expect(
      accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false, canOpenBeside: true, newSession: true })
    ).toBe(true)
    // Ob „Neue Session mit Datei…“ im Menü steht, sagt die Oberfläche immer (session-templates/08).
    expect(accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false, canOpenBeside: true })).toBe(false)
    expect(
      accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false, canOpenBeside: true, newSession: 'ja' })
    ).toBe(false)
    expect(accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false })).toBe(false)
    expect(accepts(explorer.showMenu.input, { path: 'a.txt' })).toBe(false)
  })

  it('nimmt für „Neue Session mit Datei…“ wahlweise die Zahl der Dateien, eine ganze Zahl ab 1 (session-templates/10)', () => {
    const menu = (newSessionFiles: unknown): unknown => ({
      path: 'a.txt',
      canInsert: false,
      canOpenBeside: true,
      newSession: true,
      newSessionFiles
    })
    expect(accepts(explorer.showMenu.input, menu(3))).toBe(true)
    expect(accepts(explorer.showMenu.input, menu(1))).toBe(true)
    for (const wrong of [0, -1, 1.5, '3', Number.NaN, 1e9])
      expect(accepts(explorer.showMenu.input, menu(wrong))).toBe(false)
  })
})
