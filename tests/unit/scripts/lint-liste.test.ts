// `npm run lint:liste` (quality/41): zählen und ordnen der Warnungen, ohne oxlint.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { alsMarkdown, listeAus, regelName, uebersicht, type Befund } from '../../../scripts/lint-liste/liste.ts'

const befund = (code: string, filename: string, line: number): Befund => ({
  code,
  filename,
  message: '',
  labels: [{ span: { line } }]
})
const BEFUNDE = [
  befund('eslint(no-shadow)', 'src/main/sessions/b.ts', 9),
  befund('eslint(no-shadow)', 'src/main/sessions/b.ts', 3),
  befund('eslint(no-shadow)', 'src\\shared\\a.ts', 1),
  befund('typescript(no-unsafe-call)', 'src/main/sessions/b.ts', 4)
]
const REGELN = ['no-shadow', 'typescript/no-unsafe-call', 'radix']

describe('lint:liste', () => {
  it('nennt Regeln wie in der Konfiguration', () => {
    expect(['eslint(radix)', 'typescript(no-unsafe-call)', 'fremd'].map(regelName)).toEqual([
      'radix',
      'typescript/no-unsafe-call',
      'fremd'
    ])
  })
  it('ordnet die kleinste Regel nach vorn und die Zeilen je Datei', () => {
    const liste = listeAus(BEFUNDE, REGELN, true)
    expect(liste.regeln.map(({ name, anzahl }) => [name, anzahl])).toEqual([
      ['typescript/no-unsafe-call', 1],
      ['no-shadow', 3]
    ])
    expect(liste.regeln[1]?.stellen).toEqual([
      { datei: 'src/main/sessions/b.ts', zeilen: [3, 9] },
      { datei: 'src/shared/a.ts', zeilen: [1] }
    ])
    expect(liste.bereiche[0]).toEqual({ name: 'src/main/sessions', anzahl: 3 })
    expect(alsMarkdown(liste)).toContain('- [ ] `src/main/sessions/b.ts`: Zeile 3, 9')
  })
  it('nennt eine Regel nur nach einem vollen Lauf fertig', () => {
    expect(listeAus(BEFUNDE, REGELN, true).fertig).toEqual(['radix'])
    expect(listeAus(BEFUNDE, REGELN, false).fertig).toEqual([])
    expect(uebersicht(listeAus([], REGELN, false))).toContain('**0 Warnungen**')
  })
  it('führt keine Regel doppelt, die schon ein Fehler ist, und meldet nur Warnungen', () => {
    interface Regelsatz {
      files?: string[]
      rules: Record<string, unknown>
    }
    const lese = (datei: string) => JSON.parse(readFileSync(datei, 'utf8')) as Regelsatz & { overrides?: Regelsatz[] }
    const neu = lese('.oxlintrc.verbesserung.json').rules
    const { rules, overrides = [] } = lese('.oxlintrc.json')
    const fuerSrc = overrides.filter(({ files }) => files?.includes('src/**/*.ts')).map((satz) => satz.rules)
    const fest = Object.assign({}, rules, ...fuerSrc) as Record<string, unknown>
    expect(fest).toMatchObject({ 'typescript/no-unsafe-call': 'error' })
    expect(Object.keys(neu).filter((name) => name in fest)).toEqual([])
    expect(new Set(Object.values(neu))).toEqual(new Set(['warn']))
  })
})
