import { describe, expect, it } from 'vitest'
import { findIndexAfter, findLabel, findStep } from '@src/renderer/src/sessions/native-find'

// Die Suche im Verlauf eines nativen Chats: Anzeige und Weiterspringen (infrastructure/27).

describe('Suche im Verlauf', () => {
  it('zeigt „n / m“ ab eins, ohne Treffer den Satz dazu', () => {
    expect(findLabel(0, 3, 'Keine Treffer')).toBe('1 / 3')
    expect(findLabel(2, 3, 'Keine Treffer')).toBe('3 / 3')
    expect(findLabel(0, 0, 'Keine Treffer')).toBe('Keine Treffer')
  })

  it('springt zyklisch: hinter dem letzten wieder zum ersten, vor dem ersten zum letzten', () => {
    expect(findStep(0, 1, 3)).toBe(1)
    expect(findStep(2, 1, 3)).toBe(0)
    expect(findStep(0, -1, 3)).toBe(2)
    expect(findStep(0, 1, 0)).toBe(0)
  })

  it('beginnt bei neuem Suchtext oder zu wenigen Treffern wieder beim ersten', () => {
    expect(findIndexAfter(2, 5, false)).toBe(2)
    expect(findIndexAfter(2, 5, true)).toBe(0)
    expect(findIndexAfter(4, 3, false)).toBe(0)
  })
})
