import { describe, expect, it } from 'vitest'
import { baseSections, continuationState } from '@src/shared/work-contexts/continuations'

const layout = (section: string, kind: string, base: boolean) =>
  ({ section, kind, hidden: false, base }) as unknown as Parameters<typeof baseSections>[1][number]
const section = (key: string, entries = ['x']) => ({ section: key, kind: key, entries })

describe('Fortsetzung: Grundkontext und Zustand (Ticket 70)', () => {
  it('nimmt nur Abschnitte des Grundkontexts mit Inhalt, in der Reihenfolge des Materials', () => {
    const layouts = [
      layout('decisions', 'decisions', true),
      layout('goal', 'goal', true),
      layout('requirements', 'requirements', true),
      layout('open-tasks', 'open-tasks', false)
    ]
    const sections = [
      section('goal'),
      section('requirements'),
      section('decisions'),
      section('open-tasks'),
      section('x', [])
    ]
    expect(baseSections(sections, layouts).map((item) => item.section)).toEqual(['goal', 'decisions'])
  })

  it('zeigt den Zustand als geschlossene Menge', () => {
    expect(continuationState({})).toBe('ready')
    expect(continuationState({ blocked: 'revoked' })).toBe('blocked')
    expect(continuationState({ outcome: 'sent', blocked: 'revoked' })).toBe('sent')
  })
})
