import { describe, expect, it } from 'vitest'
import { sessionPrint } from '@src/shared/autopilot/session-print'
import { session } from '../../builders'

/** Seltener neu lesen (always-on-agents/12, Q47): nur Liste, Status und Ort einer Session zählen. */

const one = session({ id: 'a', status: 'running', location: 'background', worktree: '/wt/f-01', automatic: true })
const two = session({ id: 'b', status: 'free', cwd: '/umgebung/sub' })

describe('Fingerabdruck der Sessions (Q47)', () => {
  it('bleibt gleich bei Transkript-Zuwachs: Aktivität, Nachrichten, Titel, Modell, Subagents', () => {
    const grown = {
      ...one,
      lastActivity: 99,
      lastMessage: 'neu',
      recentMessages: ['x', 'neu'],
      title: 'Titel',
      model: 'opus',
      waitingFor: 'permission prompt',
      subagents: [{ id: 's', name: 'Helfer', status: 'running' as const }]
    }
    expect(sessionPrint([grown, two])).toBe(sessionPrint([one, two]))
  })

  it('bleibt gleich, wenn sich nur die Reihenfolge der Liste ändert', () => {
    expect(sessionPrint([two, one])).toBe(sessionPrint([one, two]))
  })

  it('ändert sich, wenn eine Session dazukommt, wegfällt oder ihre ID wechselt', () => {
    const before = sessionPrint([one])
    expect(sessionPrint([one, two])).not.toBe(before)
    expect(sessionPrint([])).not.toBe(before)
    expect(sessionPrint([{ ...one, id: two.id, replaces: [one.id] }])).not.toBe(before)
  })

  it('ändert sich mit dem Status', () => {
    expect(sessionPrint([{ ...one, status: 'needs-you' }])).not.toBe(sessionPrint([one]))
    expect(sessionPrint([{ ...one, status: undefined }])).not.toBe(sessionPrint([one]))
  })

  it('ändert sich mit dem Ort: Arbeitsordner, Worktree, wo sie läuft', () => {
    const before = sessionPrint([one])
    expect(sessionPrint([{ ...one, cwd: '/anders' }])).not.toBe(before)
    expect(sessionPrint([{ ...one, worktree: '/wt/f-02' }])).not.toBe(before)
    expect(sessionPrint([{ ...one, worktreeRemoved: true }])).not.toBe(before)
    expect(sessionPrint([{ ...one, location: 'terminal' }])).not.toBe(before)
  })

  it('ändert sich mit dem, was der Wächter sonst liest: archiviert, automatisch', () => {
    const before = sessionPrint([one])
    expect(sessionPrint([{ ...one, archived: true }])).not.toBe(before)
    expect(sessionPrint([{ ...one, automatic: undefined }])).not.toBe(before)
  })

  it('unterscheidet unbekannten Status von einer leeren Liste', () => {
    expect(sessionPrint(undefined)).not.toBe(sessionPrint([]))
  })
})
