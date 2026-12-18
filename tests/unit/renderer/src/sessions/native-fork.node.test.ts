import { describe, expect, it } from 'vitest'
import {
  forkAction,
  forkDisabled,
  forkName,
  forkSeed,
  forkTooLong,
  pendingRestores
} from '@src/renderer/src/sessions/native-fork'
import { MAX_PROMPT } from '@src/shared/contract/values'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

const labels = { user: 'Du', agent: 'Agent' }
const rows = [
  { kind: 'user', id: 'uone' },
  { kind: 'event', id: 'e1' },
  { kind: 'assistant', id: 'a1', text: 'Antwort' },
  { kind: 'assistant', id: 'a2' },
  { kind: 'user', id: 'utwo' },
  { kind: 'assistant', id: 'a3' }
] as NativeRow[]
const texts = new Map([
  ['uone', 'Erste Frage'],
  ['utwo', 'Zweite Frage'],
  ['a3', 'Später']
])

describe('forkSeed: Entwurf einer Abzweigung', () => {
  it('nimmt das Gespräch bis zur Frage mit Absendern, die Frage ohne, leere Antworten und Ereignisse nicht', () => {
    expect(forkSeed(rows, texts, 'two', labels)).toBe('Du\nErste Frage\n\nAgent\nAntwort\n\nZweite Frage')
  })

  it('bleibt leer, wenn die Frage nicht im Verlauf steht', () => {
    expect(forkSeed(rows, texts, 'drei', labels)).toBe('')
  })
})

describe('Abzweigen: Knopf, Name und was zurückzusetzen bleibt (infrastructure/27)', () => {
  const ready = { busy: false, stale: false, branch: true, text: 'Weiter so', selected: 0 }

  it('gesperrt, solange eine Antwort aussteht, nach einem neuen Turn, ohne Text oder mit zu langem', () => {
    expect(forkDisabled(ready)).toBe(false)
    expect(forkDisabled({ ...ready, busy: true })).toBe(true)
    expect(forkDisabled({ ...ready, stale: true })).toBe(true)
    expect(forkDisabled({ ...ready, text: '  ' })).toBe(true)
    expect(forkDisabled({ ...ready, text: 'x'.repeat(MAX_PROMPT + 1) })).toBe(true)
    expect(forkTooLong('x'.repeat(MAX_PROMPT))).toBe(false)
  })

  it('nur zurücksetzen geht erst mit einer gewählten Datei, auch ohne Text', () => {
    expect(forkDisabled({ ...ready, branch: false, text: '' })).toBe(true)
    expect(forkDisabled({ ...ready, branch: false, text: '', selected: 1 })).toBe(false)
  })

  it('das Wort auf dem Knopf und der Name der neuen Session', () => {
    const words = { confirm: 'Zurücksetzen', both: 'Beides', start: 'Abzweigen' }
    expect(forkAction(false, 2, words)).toBe('Zurücksetzen')
    expect(forkAction(true, 2, words)).toBe('Beides')
    expect(forkAction(true, 0, words)).toBe('Abzweigen')
    expect(forkName('Zweig', 'Plan')).toBe('Zweig · Plan')
    expect(forkName('Zweig', 'x'.repeat(2000))).toHaveLength(1000)
  })

  it('zurückzusetzen sind die gewählten Dateien, die es noch nicht sind', () => {
    const files = [{ version: 'a' }, { version: 'b' }, { version: 'c' }]
    expect(pendingRestores(files, ['c', 'a', 'b'], ['b'])).toEqual([{ version: 'a' }, { version: 'c' }])
  })
})
