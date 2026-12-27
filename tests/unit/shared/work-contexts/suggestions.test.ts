import { describe, expect, it } from 'vitest'
import { checkAccess, type AccessState, type AgentRecipient } from '@src/shared/work-contexts/access'
import { claimedTests, contributionRoute } from '@src/shared/work-contexts/suggestions'
import { SECTION_KINDS, templateSections } from '@src/shared/work-contexts/templates'

const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const grant = (use: 'target' | 'source') => ({
  id: crypto.randomUUID(),
  scope: 'session' as const,
  use,
  session: 's1',
  instance: 'codex',
  agent: 'codex',
  account: 'konto-a',
  created: 0
})
const state = (use: 'target' | 'source' = 'target'): AccessState => ({
  sections: templateSections('feature').map(({ right }) => right),
  grants: [grant(use)]
})
const way = (section: string, access = state(), propose = false) =>
  contributionRoute(
    checkAccess({ recipient: agent, purpose: 'write', at: 1, section, state: access }),
    checkAccess({ recipient: agent, purpose: 'suggest', at: 1, section, state: access }),
    propose
  )

describe('Weg eines Agentenbeitrags je Abschnitt (Ticket 61)', () => {
  it('übernimmt nach den Vorlagenrechten nur erledigte Aufgaben, Dateien und Tests direkt', () => {
    expect(Object.fromEntries(SECTION_KINDS.map((kind) => [kind, way(kind)]))).toEqual({
      goal: 'propose',
      requirements: 'propose',
      decisions: 'propose',
      architecture: 'propose',
      'done-tasks': 'apply',
      'open-tasks': 'propose',
      blockers: 'propose',
      discarded: 'propose',
      files: 'apply',
      tests: 'apply',
      'next-steps': 'propose'
    })
  })

  it('schlägt auf Wunsch auch vor, wo direkt erlaubt wäre, und lehnt Privates und Quellen ab', () => {
    expect(way('tests', state(), true)).toBe('propose')
    expect(way('eigener')).toEqual({ reason: 'denied', cause: 'private' })
    expect(way('tests', state('source'))).toEqual({ reason: 'denied', cause: 'source-read-only' })
    const reading = { ...state(), sections: [{ section: 'goal', role: 'read' as const, confirm: true, export: false }] }
    expect(way('goal', reading)).toEqual({ reason: 'denied', cause: 'read-only' })
  })

  it('zählt nur Prüfergebnisse, deren heutige Fassung ein Agent angab', () => {
    const entries = [
      { id: 'a', section: 'tests', text: 'grün' },
      { id: 'b', section: 'tests', text: 'rot' },
      { id: 'c', section: 'tests', text: ' ' },
      { id: 'd', section: 'decisions', text: 'x' }
    ]
    const origins = [
      { entry: 'a', origin: 'agent' as const, author: 'codex', revision: 2 },
      { entry: 'b', origin: 'system' as const, revision: 3 },
      { entry: 'c', origin: 'agent' as const, revision: 4 },
      { entry: 'd', origin: 'agent' as const, revision: 5 }
    ]
    expect(claimedTests(entries, origins)).toBe(1)
  })
})
