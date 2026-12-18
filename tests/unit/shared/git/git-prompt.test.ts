import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/git-prompt.json'
import { promptState, promptTail } from '@src/shared/git/git-prompt'

describe('Abfrage im sichtbaren Terminal (fixtures/git/git-prompt.json)', () => {
  it.each(table.cases)('$name', ({ output, expected }) => {
    expect(promptState(output)).toBe(expected)
  })

  it('nur das Ende der Ausgabe zählt', () => {
    const long = `${'x'.repeat(5000)}\r\nPassword for 'https://a@b': `
    expect(promptTail(long).length).toBeLessThan(long.length)
    expect(promptState(long)).toBe('prompt')
  })
})
