import { describe, expect, it } from 'vitest'
import type { CompareRow } from '@src/shared/work-contexts/exchange-import'
import {
  choiceOf,
  choose,
  decisionsFor,
  emptyDecisions,
  openCount
} from '@src/renderer/src/work-contexts/exchange-decisions'

const row = (key: string, change: CompareRow['change'], local: string | null, file: string | null): CompareRow => ({
  key,
  part: 'entry',
  section: 'goal',
  name: 'Ziel',
  change,
  local,
  file
})

describe('Entscheidungen im Abgleich (Ticket 68)', () => {
  it('beginnt ohne Vorauswahl und zählt eine leere Kombination als offen', () => {
    const items = [row('a', 'conflict', 'L', 'D'), row('b', 'changed', 'L', 'D')]
    let state = emptyDecisions()
    expect(openCount(items, state, 'import')).toBe(1)
    expect(openCount(items, state, 'export')).toBe(2)
    state = choose(state, items[0]!, 'combined')
    expect(state.texts['a']).toBe('L\n\nD')
    state = { ...state, texts: { a: ' ' } }
    expect(openCount(items, state, 'import')).toBe(1)
  })

  it('öffnet eine Entscheidung wieder, wenn sich eine Fassung ändert, und behält den Kombinationstext', () => {
    const first = row('a', 'conflict', 'L', 'D')
    const state = { ...choose(emptyDecisions(), first, 'combined'), texts: { a: 'eigener Text' } }
    expect(decisionsFor([first], state, 'import')).toEqual([{ key: 'a', choice: 'combined', text: 'eigener Text' }])
    const changed = row('a', 'conflict', 'L', 'D neu')
    expect(choiceOf(state, changed)).toBeUndefined()
    expect(decisionsFor([changed], state, 'import')).toEqual([])
    expect(state.texts['a']).toBe('eigener Text')
  })
})
