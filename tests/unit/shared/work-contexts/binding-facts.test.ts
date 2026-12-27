import { describe, expect, it } from 'vitest'
import { bindingFacts } from '@src/shared/work-contexts/binding-facts'

const S1 = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'
const S2 = '7b2e1c63-46b2-4e6f-8b4c-3a5a1c1d2b10'
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const words = { target: 'Schreibziel', none: 'Gelöst' }
const link = (session: string, contextId: string, role: 'target' | 'none', updated: number) => ({
  session,
  contextId,
  role,
  updated
})

describe('Sessionbindungen als Fakt (Ticket 62.1)', () => {
  it('hält Bindung an B und Lösung von A mit dem Zeitpunkt des Bestands fest', () => {
    const links = [link(S1, A, 'none', 40), link(S1, B, 'target', 40)]
    expect(bindingFacts(links, S1, { prior: A, next: B }, words)).toEqual([
      {
        contextId: B,
        draft: {
          key: expect.any(String),
          kind: 'session',
          subject: `${S1.slice(0, 8)} · Schreibziel`,
          source: 'minimap',
          session: S1,
          at: 40
        }
      },
      {
        contextId: A,
        draft: expect.objectContaining({ kind: 'session', subject: `${S1.slice(0, 8)} · Gelöst`, at: 40 })
      }
    ])
  })

  it('Lösen ohne neues Ziel nennt nur den bisherigen Stand', () => {
    const facts = bindingFacts([link(S1, A, 'none', 9)], S1, { prior: A, next: undefined }, words)
    expect(facts.map(({ contextId }) => contextId)).toEqual([A])
  })

  it('ein erneutes Binden an denselben Stand ist kein Wechsel', () => {
    expect(bindingFacts([link(S1, A, 'target', 50)], S1, { prior: A, next: A }, words)).toEqual([])
  })

  it('A nach B nach A ist eine neue Bindung an A', () => {
    const first = bindingFacts([link(S1, A, 'target', 10)], S1, { next: A }, words)[0]?.draft.key
    const back = bindingFacts([link(S1, A, 'target', 30)], S1, { prior: B, next: A }, words)[0]?.draft.key
    expect(first).toBeDefined()
    expect(back).not.toBe(first)
  })

  it('übergeht Zeilen anderer Sessions und fehlende oder widersprechende Zeilen', () => {
    // Die Zeile gehört S2; S1 hat im Bestand keine Bindung, also kein Zeitpunkt und kein Fakt.
    expect(bindingFacts([link(S2, B, 'target', 5)], S1, { prior: A, next: B }, words)).toEqual([])
    // B ist laut Bestand nicht Ziel, A nicht gelöst: Der Wechsel ist nicht belegt.
    expect(bindingFacts([link(S1, B, 'none', 5), link(S1, A, 'target', 5)], S1, { prior: A, next: B }, words)).toEqual(
      []
    )
  })
})
