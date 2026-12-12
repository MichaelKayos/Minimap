import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/timed-out-removal.json'
import { onlyDeletions, retryStep } from '@src/shared/git/timed-out-removal'

describe('Nur gelöschte Dateien? (fixtures/git/timed-out-removal.json)', () => {
  it.each(table.status)('$name', ({ output, deletionsOnly }) => {
    expect(onlyDeletions(output)).toBe(deletionsOnly)
  })
})

describe('Nächster Schritt nach dem Zeitlimit (fixtures/git/timed-out-removal.json)', () => {
  it.each(table.step)('$name', ({ facts, expected }) => {
    expect(retryStep(facts)).toBe(expected)
  })
})
