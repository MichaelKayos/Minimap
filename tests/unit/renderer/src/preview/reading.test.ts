import { describe, expect, it } from 'vitest'
import { canTakeOver, isAtEnd, mergeRendered, topLineIndex } from '../../../../../src/renderer/src/preview/reading'

describe('canTakeOver', () => {
  it('geht nur aus einem Terminal ohne Host-App', () => {
    expect(canTakeOver({ location: 'terminal', hostApp: undefined })).toBe(true)
    expect(canTakeOver({ location: 'terminal', hostApp: 'vscode' })).toBe(false)
    expect(canTakeOver({ location: 'background', hostApp: undefined })).toBe(false)
    expect(canTakeOver(undefined)).toBe(false)
  })
})

describe('isAtEnd', () => {
  it('gilt knapp über dem Ende noch als unten', () => {
    expect(isAtEnd({ scrollHeight: 1000, scrollTop: 561, clientHeight: 400 })).toBe(true)
    expect(isAtEnd({ scrollHeight: 1000, scrollTop: 560, clientHeight: 400 })).toBe(false)
    expect(isAtEnd({ scrollHeight: 300, scrollTop: 0, clientHeight: 400 })).toBe(true)
  })
})

describe('topLineIndex', () => {
  it('überspringt einen schmalen Rest oberhalb der Lesezeile', () => {
    expect(topLineIndex([110, 200, 300], 100)).toBe(1)
    expect(topLineIndex([117, 200], 100)).toBe(0)
  })

  it('findet nichts, wenn alles darüber liegt', () => {
    expect(topLineIndex([50, 60], 100)).toBeUndefined()
    expect(topLineIndex([], 0)).toBeUndefined()
  })
})

describe('mergeRendered', () => {
  const base = (rendered: [string, string | null][], current: string[]) => ({
    rendered: new Map(rendered),
    current: new Set(current)
  })

  it('übernimmt die Ergebnisse und merkt die Texte als aktuell', () => {
    const result = mergeRendered({
      before: base([], []),
      shown: new Set(['a', 'b']),
      texts: ['a', 'b'],
      htmls: ['<p>a</p>', undefined],
      jobLanguage: 'de',
      language: 'de'
    })
    expect([...result.rendered]).toEqual([['a', '<p>a</p>'], ['b', null]])
    expect([...result.current]).toEqual(['a', 'b'])
  })

  it('wirft Texte weg, die die Session nicht mehr zeigt', () => {
    const result = mergeRendered({
      before: base([['alt', '<p>alt</p>'], ['a', '<p>a</p>']], ['alt', 'a']),
      shown: new Set(['a']),
      texts: [],
      htmls: undefined,
      jobLanguage: 'de',
      language: 'de'
    })
    expect([...result.rendered.keys()]).toEqual(['a'])
    expect([...result.current]).toEqual(['a'])
  })

  it('hält das Ergebnis eines Auftrags in der alten Sprache für nicht fertig', () => {
    const before = base([['a', '<p>alt</p>']], [])
    const result = mergeRendered({
      before,
      shown: new Set(['a', 'b']),
      texts: ['a', 'b'],
      htmls: [undefined, '<p>b</p>'],
      jobLanguage: 'en',
      language: 'de'
    })
    // `a` scheiterte, behält aber das alte HTML; `b` ist besser als Klartext.
    expect(result.rendered.get('a')).toBe('<p>alt</p>')
    expect(result.rendered.get('b')).toBe('<p>b</p>')
    expect(result.current.size).toBe(0)
  })

  it('merkt einen gescheiterten Text, den es noch nicht kannte, auch in der alten Sprache', () => {
    const result = mergeRendered({
      before: base([], []),
      shown: new Set(['a']),
      texts: ['a'],
      htmls: [undefined],
      jobLanguage: 'en',
      language: 'de'
    })
    expect(result.rendered.get('a')).toBeNull()
  })
})
