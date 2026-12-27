import { describe, expect, it } from 'vitest'
import {
  designNameOf,
  designTokensOf,
  guidanceSource,
  worktreeDiffers,
  type DesignTokens
} from '@src/shared/studio/design-system'
import { TOKENS_HEADER, tokensCss } from '@src/shared/studio/design-tokens'
import { isStudioId, studioId } from '@src/shared/studio/ids'

const minimal = { name: 'Marketing', colors: { brand: '#e4572e' } }

const tokensOf = (data: unknown): DesignTokens => {
  const read = designTokensOf(data)
  if ('reason' in read) throw new Error(read.reason)
  return read.tokens
}

describe('Tokens einer DESIGN.md prüfen (D20)', () => {
  it('nimmt name und colors als Pflicht und die übrigen Abschnitte als frei', () => {
    expect(tokensOf(minimal)).toEqual({
      name: 'Marketing',
      colors: { brand: '#e4572e' },
      typography: {},
      spacing: {},
      rounded: {},
      components: undefined
    })
  })

  it('übergeht unbekannte Schlüssel, statt zu scheitern', () => {
    expect(tokensOf({ ...minimal, description: 'x', motion: { fast: '120ms' }, version: 3 }).name).toBe('Marketing')
  })

  it.each([
    ['kein Objekt', ['a'], 'invalid-format'],
    ['ohne Namen', { colors: { a: '#fff' } }, 'missing-name'],
    ['mit leerem Namen', { name: '  ', colors: { a: '#fff' } }, 'missing-name'],
    ['ohne Farben', { name: 'A' }, 'missing-colors'],
    ['mit Farben als Liste', { name: 'A', colors: ['#fff'] }, 'invalid-tokens'],
    ['mit leerem Wert', { name: 'A', colors: { a: '' } }, 'invalid-tokens'],
    ['mit Semikolon im Wert', { name: 'A', colors: { a: '#fff; color: red' } }, 'invalid-tokens'],
    ['mit Klammer im Wert', { name: 'A', colors: { a: 'red } body {' } }, 'invalid-tokens'],
    ['mit Tag im Wert', { name: 'A', colors: { a: '</style><script>' } }, 'invalid-tokens'],
    ['mit Kommentar im Wert', { name: 'A', colors: { a: 'red /* x' } }, 'invalid-tokens'],
    ['mit offenem Anführungszeichen', { name: 'A', spacing: { s: '"4px' }, colors: { a: 'red' } }, 'invalid-tokens'],
    ['mit unsicherem Schlüssel', { name: 'A', colors: { 'a b': 'red' } }, 'invalid-tokens'],
    ['mit flacher Schrift', { name: 'A', colors: { a: 'red' }, typography: { body: '14px' } }, 'invalid-tokens'],
    ['mit Komponenten als Text', { name: 'A', colors: { a: 'red' }, components: 'button' }, 'invalid-tokens']
  ])('liefert für eine Datei %s einen Grund, keinen Wurf', (_label, data, reason) => {
    expect(designTokensOf(data)).toEqual({ reason })
  })

  it('liest den Namen auch aus ungültigen Tokens, wenn er passt', () => {
    expect(designNameOf({ name: ' Ohne Farben ' })).toBe('Ohne Farben')
    expect(designNameOf({ name: 3 })).toBeUndefined()
  })
})

describe('tokens.css erzeugen (D10)', () => {
  const tokens = tokensOf({
    name: 'Kundenportal',
    colors: { base: '#fff', accentFill: '#2f6fde' },
    typography: { 'body-small': { fontFamily: 'Inter, sans-serif', fontWeight: 400, line_height: 1.5 } },
    spacing: { s: '8px' },
    rounded: { m: '6px' },
    components: { button: { backgroundColor: '{colors.accentFill}' } }
  })

  it('schreibt --ds-Variablen in fester Reihenfolge, ohne Komponenten', () => {
    expect(tokensCss(tokens)).toBe(
      [
        TOKENS_HEADER,
        ':root {',
        '  --ds-color-base: #fff;',
        '  --ds-color-accent-fill: #2f6fde;',
        '  --ds-typography-body-small-font-family: Inter, sans-serif;',
        '  --ds-typography-body-small-font-weight: 400;',
        '  --ds-typography-body-small-line-height: 1.5;',
        '  --ds-spacing-s: 8px;',
        '  --ds-rounded-m: 6px;',
        '}',
        ''
      ].join('\n')
    )
  })

  it('ergibt aus gleicher Eingabe dieselbe Datei', () => {
    expect(tokensCss(tokensOf(structuredClone({ ...minimal })))).toBe(tokensCss(tokensOf(minimal)))
  })
})

describe('Leitlinienteil für den guidance_hash (D17)', () => {
  it('deckt Text und Komponenten ab, nicht Zeilenenden und Leerraum am Ende', () => {
    const components = { button: { rounded: '6px' } }
    expect(guidanceSource('# A\r\nText  \r\n', components)).toBe(guidanceSource('# A\nText\n\n', components))
    expect(guidanceSource('# A', components)).not.toBe(guidanceSource('# A', { button: { rounded: '7px' } }))
    expect(guidanceSource('# A', undefined)).not.toBe(guidanceSource('# B', undefined))
  })
})

describe('Abweichung im Worktree (D22)', () => {
  it('meldet nur einen anderen Inhalt, nicht andere Zeilenenden oder eine fehlende Datei', () => {
    expect(worktreeDiffers('a\nb\n', 'a\nc\n')).toBe(true)
    expect(worktreeDiffers('a\nb\n', 'a\r\nb\r\n')).toBe(false)
    expect(worktreeDiffers('a', undefined)).toBe(false)
    expect(worktreeDiffers(undefined, 'a')).toBe(false)
  })
})

describe('IDs der Designsysteme (S7)', () => {
  it('kennt das Präfix ds', () => {
    const id = studioId('ds', Date.UTC(2026, 11, 18), new Uint8Array([1, 2, 3, 4, 5]))
    expect(isStudioId('ds', id)).toBe(true)
    expect(isStudioId('pr', id)).toBe(false)
    expect(isStudioId('ds', 'ds-zu-kurz')).toBe(false)
  })
})
