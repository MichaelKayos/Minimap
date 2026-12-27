// Ticket 52: Hinweise zu einem gültigen C4-Modell mit stabilen IDs und die Erreichbarkeit in beiden Richtungen.
// Hinweise blockieren nichts; Erreichbarkeit folgt nur den Beziehungen des Modells und ist kein Laufzeitnachweis.
import fixture from '@fixtures/agent-driven-interactions/c4/evidence.json'
import { describe, expect, it } from 'vitest'
import { c4Evidence, readEvidenceCopy } from '@src/shared/interactions/c4/evidence'
import { c4Findings } from '@src/shared/interactions/c4/findings'
import { c4Reach } from '@src/shared/interactions/c4/reach'
import type { C4Model } from '@src/shared/interactions/c4/model'
import { exampleModel } from './c4.testutil'

const current = () => {
  const read = readEvidenceCopy(fixture.copies.current)
  if ('reason' in read) throw new Error('Kopie ungültig')
  return read.copy
}

describe('Hinweise mit stabilen IDs', () => {
  it('nennt Annahmen ohne Quelle, fehlende, veraltete und ungeprüfte Belege je Element', () => {
    const model = exampleModel()
    const ids = c4Findings(model, c4Evidence(model, current())).map((finding) => finding.id)
    expect(ids).toContain('assumption.mini')
    expect(ids).toContain('missing_evidence.adapter')
    expect(ids).toContain('unchecked_path.verify')
    expect(ids).not.toContain('assumption.user')
    expect(ids.some((id) => id.startsWith('stale_evidence.'))).toBe(false)
  })

  it('ohne Kopie gibt es keine Belegbefunde außer ungeprüften Pfaden', () => {
    const model = exampleModel()
    const kinds = new Set(c4Findings(model, c4Evidence(model, undefined)).map((finding) => finding.kind))
    expect(kinds.has('missing_evidence')).toBe(false)
    expect(kinds.has('stale_evidence')).toBe(false)
    expect(kinds.has('unchecked_path')).toBe(true)
  })

  it('nennt ungenutzte Elemente, verborgene Beziehungen, unklare Aktionen, große Sichten und Zyklen', () => {
    const model: C4Model = structuredClone(exampleModel())
    model.elements.push({ id: 'lonely', label: 'Allein', kind: 'person', description: 'Nirgends gezeigt' })
    model.relations.push({ id: 'back', from: 'cli', to: 'mini', label: 'uses', protocol: 'stdio' })
    const findings = c4Findings(model, c4Evidence(model, undefined))
    const ids = findings.map((finding) => finding.id)
    expect(ids).toContain('unused_element.lonely')
    expect(ids).toContain('hidden_relation.back')
    expect(ids).toContain('vague_action.back')
    expect(findings.find((finding) => finding.kind === 'relation_cycle')).toEqual({
      id: 'relation_cycle.back',
      kind: 'relation_cycle',
      target: 'back',
      relations: ['back', 'hands']
    })
  })

  it('ein Zyklus hat dieselbe ID, gleich wo die Suche ihn betritt', () => {
    const model: C4Model = structuredClone(exampleModel())
    model.relations.push({ id: 'back', from: 'cli', to: 'mini', label: 'gibt zurück', protocol: 'stdio' })
    const reversed: C4Model = {
      ...model,
      elements: [...model.elements].reverse(),
      relations: [...model.relations].reverse()
    }
    const cycles = (one: C4Model) =>
      c4Findings(one, c4Evidence(one, undefined)).filter((finding) => finding.kind === 'relation_cycle')
    expect(cycles(reversed)).toEqual(cycles(model))
    expect(cycles(model)).toHaveLength(1)
  })

  it('IDs hängen an Element- und Beziehungs-IDs, nicht an der Reihenfolge', () => {
    const model = exampleModel()
    const reordered: C4Model = { ...model, elements: [...model.elements].reverse() }
    const idsOf = (one: C4Model) =>
      c4Findings(one, c4Evidence(one, current()))
        .map((finding) => finding.id)
        .sort()
    expect(idsOf(reordered)).toEqual(idsOf(model))
    expect(new Set(idsOf(model)).size).toBe(idsOf(model).length)
  })
})

describe('Erreichbarkeit in beiden Richtungen', () => {
  it('folgt den Beziehungen vorwärts und rückwärts mit kürzester Distanz, ohne den Ausgangspunkt', () => {
    const reach = c4Reach(exampleModel(), 'route')
    expect(reach.downstream).toEqual([
      { id: 'answers', distance: 1 },
      { id: 'adapter', distance: 2 },
      { id: 'cli', distance: 3 },
      { id: 'service', distance: 4 }
    ])
    expect(reach.upstream).toEqual([
      { id: 'chat', distance: 1 },
      { id: 'user', distance: 2 }
    ])
    expect(reach.basis).toBe('model')
  })

  it('ein unbekanntes Element erreicht nichts', () => {
    expect(c4Reach(exampleModel(), 'fehlt')).toEqual({ downstream: [], upstream: [], basis: 'model' })
  })
})
