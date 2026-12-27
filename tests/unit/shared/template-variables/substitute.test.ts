import { describe, expect, it } from 'vitest'
import { placeholderPattern } from '@src/shared/template-variables/grammar'
import { substitute } from '@src/shared/template-variables/substitute'

const worktree = { name: 'wt', branch: 'feature/x', base: 'main' }

const matches = (name: string) => `{{${name}}}`.match(placeholderPattern())

describe('Grammatik der Namen', () => {
  it.each(['datei', 'file', 'feature-ordner', 'a1', 'baustein:claude-md-zuerst'])('%s ist ein Name', (name) =>
    expect(matches(name)).toEqual([`{{${name}}}`])
  )

  it.each(['Datei', 'foo_bar', '1a', '-a', 'start.ticket', 'baustein:', 'x:y', ''])('%s ist kein Name', (name) =>
    expect(matches(name)).toBeNull()
  )

  it('lässt einen Namen außerhalb der Grammatik als Text stehen und nennt ihn nicht', () => {
    const text = '{{Datei}} {{foo_bar}} {{start.ticket}} {{ worktree }}'
    expect(substitute(text, 'worktree', { worktree })).toEqual({ text, unknown: [], used: [] })
  })
})

describe('substitute', () => {
  it('setzt bekannte Variablen ein, in beiden Sprachen, und nennt ihre IDs', () => {
    const result = substitute('{{worktree}} auf {{branch}} von {{base}}', 'worktree', { worktree })
    expect(result).toEqual({ text: 'wt auf feature/x von main', unknown: [], used: ['worktree', 'branch', 'base'] })
  })

  it('lässt Unbekanntes stehen und nennt es einmal in unknown', () => {
    const result = substitute('{{gibts-nicht}} {{baustein:x}} {{gibts-nicht}} {{branch}}', 'worktree', { worktree })
    expect(result.text).toBe('{{gibts-nicht}} {{baustein:x}} {{gibts-nicht}} feature/x')
    expect(result.unknown).toEqual(['gibts-nicht', 'baustein:x'])
  })

  it('lässt eine Variable stehen, die es in dieser Vorlage nicht gibt; ein späterer Schritt setzt sie ein', () => {
    const result = substitute('Bearbeite {{datei}} in {{worktree}}.', 'free-session', { file: '@a.md' })
    expect(result.text).toBe('Bearbeite @a.md in {{worktree}}.')
    expect(result.unknown).toEqual(['worktree'])
  })

  it('ergibt für eine bekannte Variable ohne Wert einen leeren Text; Leerraum am Zeilenende fällt weg', () => {
    const result = substitute('Branch: {{branch}}\nBasis: {{base}}  {{worktree}}\nWeiter', 'worktree', {})
    expect(result.text).toBe('Branch:\nBasis:\nWeiter')
  })

  it('lässt Leerraum am Zeilenende stehen, den keine Variable hinterlässt', () => {
    expect(substitute('a  \n{{branch}} b  ', 'worktree', { worktree }).text).toBe('a  \nfeature/x b  ')
  })

  it('setzt Werte wörtlich ein und liest eingesetzte Werte nicht noch einmal', () => {
    const setup = { project: '$& {{tickets}}', tickets: '.scratch' }
    expect(substitute('{{project}} {{tickets}}', 'setup', { setup }).text).toBe('$& {{tickets}} .scratch')
  })

  it('nimmt beim Minimap-Abschnitt das Zeilenende danach mit', () => {
    const setup = { project: 'p', tickets: 't', section: 'S\n' }
    expect(substitute('a\n{{section}}\nb\n{{section}}\r\nc{{section}}', 'setup-agents', { setup }).text).toBe(
      'a\nS\nb\nS\ncS\n'
    )
  })
})
