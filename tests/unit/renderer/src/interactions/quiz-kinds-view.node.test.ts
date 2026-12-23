// Ticket 39: reine Hilfen für Zuordnung, Reihenfolge, Lückentext und Bildmarkierung. Antworten und Lösungen als
// Wörter, die Bereiche unter einem Punkt im Bild und das Umschalten einer Markierung.
import { describe, expect, it } from 'vitest'
import { valueText } from '@src/renderer/src/interactions/quiz-view'
import { regionAt, toggledId } from '@src/renderer/src/interactions/quiz-kinds-view'
import { interactionQuiz as words } from '@src/shared/i18n/de/interaction-quiz'

const base = { question: 'Frage?', points: 1, hint: false }
const options = [
  { id: 'frame', label: 'App-Rahmen' },
  { id: 'mcp', label: 'MCP-Server' }
]

describe('valueText für die neuen Arten', () => {
  it('schreibt eine Zuordnung als Paare in der Reihenfolge der Vorgaben, offene Vorgaben fehlen', () => {
    const task = {
      ...base,
      id: 'roles',
      kind: 'matching' as const,
      options,
      prompts: [
        { id: 'wait', label: 'Warten' },
        { id: 'show', label: 'Zeigen' }
      ]
    }
    expect(valueText(task, { show: 'frame', wait: 'mcp' }, words)).toBe('Warten → MCP-Server · Zeigen → App-Rahmen')
    expect(valueText(task, { show: 'frame' }, words)).toBe('Zeigen → App-Rahmen')
  })

  it('nummeriert eine Reihenfolge', () => {
    const task = { ...base, id: 'flow', kind: 'ordering' as const, options }
    expect(valueText(task, ['mcp', 'frame'], words)).toBe('1. MCP-Server · 2. App-Rahmen')
  })

  it('setzt Lücken in den Text ein und zeigt offene Lücken als leer', () => {
    const task = {
      ...base,
      id: 'gaps',
      kind: 'cloze' as const,
      segments: [{ text: 'Liefert ' }, { gap: 'tool' }, { text: ' den Zustand ' }, { gap: 'state' }, { text: '.' }]
    }
    expect(valueText(task, { tool: 'wait_for_response', state: 'pending' }, words)).toBe(
      'Liefert [wait_for_response] den Zustand [pending].'
    )
    expect(valueText(task, { tool: 'wait_for_response' }, words)).toBe('Liefert [wait_for_response] den Zustand […].')
  })

  it('nennt markierte Bereiche mit ihrer Beschriftung', () => {
    const task = { ...base, id: 'figure', kind: 'hotspot' as const, options }
    expect(valueText(task, ['frame'], words)).toBe('App-Rahmen')
    expect(valueText(task, [], words)).toBe('Keine Antwort')
  })
})

describe('Bereiche im Bild', () => {
  const regions = [
    { id: 'agent', x: 0, y: 0, width: 500, height: 1000 },
    { id: 'frame', x: 400, y: 0, width: 600, height: 500 }
  ]

  it('findet den ersten Bereich unter einem Punkt in Tausendsteln, Ränder eingeschlossen', () => {
    expect(regionAt(regions, 100, 900)).toBe('agent')
    expect(regionAt(regions, 450, 100)).toBe('agent')
    expect(regionAt(regions, 1000, 500)).toBe('frame')
    expect(regionAt(regions, 800, 800)).toBeUndefined()
  })

  it('schaltet eine Markierung um und hält die Reihenfolge der Bereiche', () => {
    const order = ['agent', 'frame', 'guest']
    expect(toggledId(['guest'], 'agent', order)).toEqual(['agent', 'guest'])
    expect(toggledId(['agent', 'guest'], 'agent', order)).toEqual(['guest'])
  })
})
