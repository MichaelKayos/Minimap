import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { conptyPrologue } from '../../../../../../src/main/adapters/node-pty/win32/da1'

/**
 * Die gemessenen Stücke des Vorspanns und Ausgabe des Programms, auch für eine
 * zweite Implementierung (technik/62). `expected: null`: Ausgabe des Programms.
 */
interface PrologueCase {
  input: string
  expected: { da1: boolean; rest: string } | null
}

const cases = JSON.parse(readFileSync(join(import.meta.dirname, '../../../../../../src/main/adapters/node-pty/win32/fixtures', 'conpty-prologue.json'), 'utf8')) as PrologueCase[]

describe('Vorspann des mitgelieferten ConPTY', () => {
  it.each(cases)('erkennt $input', ({ input, expected }) => {
    expect(conptyPrologue(input)).toEqual(expected ?? undefined)
  })
})
