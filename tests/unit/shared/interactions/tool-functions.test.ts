// Ticket 23 (Q69): Ein gespeichertes Werkzeug nennt seine Funktionen, lokale zuerst, und markiert die, die einen
// Agenten brauchen. Eine Custom-Seite ist kein Werkzeug.
import { describe, expect, it } from 'vitest'
import { needsAgent, suitsAsTool, toolFunctions } from '@src/shared/interactions/tool-functions'

const marked = (item: Parameters<typeof toolFunctions>[0]) =>
  toolFunctions(item).map((fn) => [fn, needsAgent(fn) ? 'agent' : 'local'])

describe('Funktionen eines Werkzeugs (Ticket 23)', () => {
  it('ein Quiz lernt und testet lokal, Teilen und Widerspruch brauchen den Agenten', () => {
    expect(marked({ block: 'quiz', purpose: 'quiz' })).toEqual([
      ['view', 'local'],
      ['versions', 'local'],
      ['learn', 'local'],
      ['selftest', 'local'],
      ['share', 'agent'],
      ['objection', 'agent'],
      ['comment', 'agent']
    ])
  })

  it('eine Entscheidung bereitet lokal vor; Senden, Live und Rückfrage brauchen den Agenten', () => {
    expect(marked({ block: 'grilling' })).toEqual([
      ['view', 'local'],
      ['versions', 'local'],
      ['draft', 'local'],
      ['send', 'agent'],
      ['live', 'agent'],
      ['research', 'agent'],
      ['comment', 'agent']
    ])
    expect(toolFunctions({ block: 'architecture', purpose: 'report' })).toContain('navigate')
    expect(toolFunctions({ block: 'report', purpose: 'report' })).toContain('followup')
  })

  it('eine Custom-Seite eignet sich nicht', () => {
    expect(suitsAsTool({})).toBe(false)
    expect(toolFunctions({})).toEqual([])
  })
})
