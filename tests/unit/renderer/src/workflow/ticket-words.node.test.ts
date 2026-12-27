import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import type { BoardTicketChange } from '@src/shared/workflow/model'
import { describeChange, statusLabel } from '@src/renderer/src/workflow/ticket-words'

const column = (id: string): string => `Spalte ${id}`
const session = 'abc' as SessionId

describe('describeChange', () => {
  it.each<[BoardTicketChange, string]>([
    [{ kind: 'stage', stage: 'review' }, 'nach „Spalte review“ verschieben'],
    [{ kind: 'criterion', index: 0, label: 'Test', checked: true }, 'Kriterium „Test“ abhaken'],
    [{ kind: 'criterion', index: 0, label: 'Test', checked: false }, 'Haken bei „Test“ entfernen'],
    [{ kind: 'addCriterion', label: 'Neu' }, 'Kriterium „Neu“ hinzufügen'],
    [{ kind: 'removeCriterion', index: 1, label: 'Alt' }, 'Kriterium „Alt“ entfernen'],
    [{ kind: 'resolve' }, 'Ticket schließen'],
    [{ kind: 'reopen' }, 'Ticket wieder öffnen'],
    [{ kind: 'archive' }, 'Ticket archivieren'],
    [{ kind: 'restore' }, 'Ticket wiederherstellen'],
    [{ kind: 'addReference', path: 'docs/a.md' }, 'docs/a.md verknüpfen'],
    [{ kind: 'removeReference', path: 'docs/a.md' }, 'Verknüpfung mit docs/a.md entfernen'],
    [{ kind: 'linkSession', sessionId: session }, 'Session verknüpfen'],
    [{ kind: 'unlinkSession', sessionIds: [session] }, 'Verknüpfung lösen']
  ])('beschreibt %j in Worten', (change, words) => {
    expect(describeChange(change, column)).toBe(words)
  })

  it('nennt beim Status das Statuswort, nicht den Tracker-Wert', () => {
    expect(describeChange({ kind: 'status', status: 'needs-triage' }, column)).toBe(
      `Status auf „${statusLabel('needs-triage')}“ setzen`
    )
  })
})
