import { describe, expect, it } from 'vitest'
import { conptyPrologue } from './windows-pty-da1'

describe('Vorspann des mitgelieferten ConPTY', () => {
  it('erkennt die gemessenen Stücke und nimmt die DA1-Abfrage heraus', () => {
    expect(conptyPrologue('\u001b[1t')).toEqual({ da1: false, rest: '\u001b[1t' })
    expect(conptyPrologue('\u001b[c\u001b[?1004h\u001b[?9001h')).toEqual({ da1: true, rest: '\u001b[?1004h\u001b[?9001h' })
    expect(conptyPrologue('\u001b[0c')).toEqual({ da1: true, rest: '' })
  })

  it('alles andere ist Ausgabe des Programms', () => {
    expect(conptyPrologue('\u001b[cHallo')).toBeUndefined()
    expect(conptyPrologue('\u001b[?1049h')).toBeUndefined()
    expect(conptyPrologue('\u001b[?1;2c')).toBeUndefined()
    expect(conptyPrologue('')).toBeUndefined()
  })
})
