/**
 * Tafel Einstieg → Ort der Vorlagenvariablen (cli-aufrufe/38, Q40): an welchem Ort (`TemplateUseId`) der Prompt einer
 * Vorlage je Einstieg ersetzt wird; dazu immer der Start, der einsetzt, was die Vorlage stehen ließ.
 */
import { describe, expect, it } from 'vitest'
import { templateEntries, USE_OF_ENTRY, usesOfEntries } from '@src/shared/workflow/templates'
import { templateVariables } from '@src/shared/template-variables/registry'

describe('Einstieg → Ort (cli-aufrufe/38)', () => {
  it('nennt jeden Einstieg; „Prototyp erstellen“ hat keinen Ort, nur Bausteine', () => {
    expect(Object.keys(USE_OF_ENTRY).sort()).toEqual([...templateEntries].sort())
    expect(USE_OF_ENTRY.prototype).toBeUndefined()
  })

  it('Tickets und die Einstiege des Autopiloten ersetzen wie eine Sitzung im Ticket', () => {
    for (const entry of ['ticket', 'bug-ticket', 'new-ticket', 'new-bug', 'auto-ticket', 'auto-bug-ticket'] as const)
      expect(USE_OF_ENTRY[entry]).toBe('ticket-session')
  })

  it('die übrigen Einstiege haben je ihre Art der Sitzungsvorlage', () => {
    expect(USE_OF_ENTRY['new-feature']).toBe('feature-session')
    expect(USE_OF_ENTRY['feature-session']).toBe('board-session')
    expect(USE_OF_ENTRY['epic-session']).toBe('epic-session')
    expect(USE_OF_ENTRY.session).toBe('free-session')
    expect(USE_OF_ENTRY.worktree).toBe('worktree')
  })

  it('jeder Ort der Tafel kommt im Verzeichnis vor', () => {
    const known = new Set(templateVariables.flatMap((variable) => variable.uses.map(({ use }) => use)))
    for (const use of Object.values(USE_OF_ENTRY)) if (use) expect(known.has(use)).toBe(true)
  })

  it('die Orte einer Vorlage: je Einstieg einmal, in der Folge der Einstiege, dazu immer der Start', () => {
    expect(usesOfEntries(['ticket', 'bug-ticket', 'epic-session'])).toEqual(['ticket-session', 'epic-session', 'start'])
    expect(usesOfEntries(['prototype'])).toEqual(['start'])
    expect(usesOfEntries([])).toEqual(['start'])
  })
})
