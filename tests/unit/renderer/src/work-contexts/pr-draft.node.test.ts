import { describe, expect, it } from 'vitest'
import { draftBranch, draftTitle, fillPrPrompt, suggestedBase } from '@src/renderer/src/work-contexts/pr-draft'
describe('PR-Auftrag', () => {
  it('bildet aus der ersten Zeile editierbare Vorschläge', () => {
    expect(draftTitle('  Grüße senden\nDetails')).toBe('Grüße senden')
    expect(draftBranch('Grüße / senden..')).toBe('feature/grusse-senden')
    expect(draftBranch('!')).toBe('')
  })
  it('verwendet den lokalen Standardbranch vor dem aktiven Branch', () => {
    expect(
      suggestedBase(
        [
          { name: 'main', current: false },
          { name: 'other', current: true }
        ],
        'main'
      )
    ).toBe('main')
    expect(suggestedBase([{ name: 'dev', current: true }], null)).toBe('dev')
  })
  it('setzt Platzhalter nur einmal ein und liest keine anderen Notizen', () => {
    expect(
      fillPrPrompt(
        '{{pr}} {{branch}} → {{base}} {{comments}}',
        { title: 'T', branch: 'b', base: 'a', platform: null },
        ['$& {{base}}']
      )
    ).toBe('T b → a $& {{base}}')
  })
})
