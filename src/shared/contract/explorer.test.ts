import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { explorer } from './explorer'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Explorer', () => {
  it('nimmt nur eine Liste von Ordnern als Text', () => {
    expect(accepts(explorer.showFolders.input, ['', 'src'])).toBe(true)
    expect(accepts(explorer.showFolders.input, ['src', 3])).toBe(false)
    expect(accepts(explorer.showFolders.input, 'src')).toBe(false)
  })

  it('verlangt für das Menü einen Pfad und ob Einfügen geht', () => {
    expect(accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false, canOpenBeside: true })).toBe(true)
    expect(accepts(explorer.showMenu.input, { path: 'a.txt', canInsert: false })).toBe(false)
    expect(accepts(explorer.showMenu.input, { path: 'a.txt' })).toBe(false)
  })
})
