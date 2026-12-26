/** Die Zeilen des Verlaufs auf dem Handy: der Name einmal je Auftrag, das Ergebnis zum Kopieren. */
import { describe, expect, it } from 'vitest'
import { chatRows, runTime } from '@src/renderer/src/phone/chat/chat-rows'
import type { HistoryEntry } from '@src/shared/session'

const user: HistoryEntry = { kind: 'message', role: 'user', text: 'Los' }
const agent: HistoryEntry = { kind: 'message', role: 'assistant', text: 'Gut' }
const tool: HistoryEntry = { kind: 'tool', name: 'Befehl', subagent: false }
const marks = (running: boolean) =>
  chatRows([user, tool, agent, tool, agent, user, agent], 5, running).map((row) =>
    row.kind === 'tools' ? 'tools' : [row.leads && 'leads', row.closes && 'closes'].filter(Boolean).join(' ')
  )

describe('Zeilen des Verlaufs', () => {
  it('nennt den Agenten einmal je Auftrag und schließt mit der letzten Antwort', () => {
    expect(marks(false)).toEqual(['', 'tools', 'leads', 'tools', 'closes', '', 'leads closes'])
  })
  it('lässt die letzte Antwort offen, solange der Auftrag läuft', () => {
    expect(marks(true).at(-1)).toBe('leads')
    expect(marks(true)[4]).toBe('closes')
  })
  it.each([
    [0, '0:00'],
    [42_900, '0:42'],
    [725_000, '12:05'],
    [3_725_000, '1:02:05']
  ])('zeigt %i ms als %s', (ms, text) => expect(runTime(ms)).toBe(text))
})
