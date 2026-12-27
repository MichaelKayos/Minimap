// Ticket 51: Sichten aus vorhandenen Elementen ableiten und ein Vorschlag gegen die gebundene Fassung. Der Vorschlag
// merkt Fassung, Ausgangsmodell und Änderungen; er nennt die betroffenen Sichten und lässt sich auf eine neuere
// Fassung neu abgleichen, nie still.
import { describe, expect, it } from 'vitest'
import { derivableViews, withDerivedView } from '@src/shared/interactions/c4/derive'
import {
  adoptReasonOf,
  affectedViews,
  proposalOf,
  proposalState,
  rebaseProposal,
  withEdit
} from '@src/shared/interactions/c4/proposal'
import type { C4Edit } from '@src/shared/interactions/c4/edit'
import type { C4Proposal } from '@src/shared/interactions/c4/proposal'
import { exampleModel } from './c4.testutil'

/** Der Vorschlag mit der Änderung; scheitert der Test, wenn sie abgewiesen wird. */
function accepted(proposal: C4Proposal, edit: C4Edit): C4Proposal {
  const next = withEdit(proposal, edit)
  if ('refusal' in next) throw new Error(`abgewiesen: ${next.refusal.rule}`)
  return next
}

describe('Sichten ableiten', () => {
  it('schlägt je System Kontext und Container, je Container Komponenten und je Komponente Code vor', () => {
    const candidates = derivableViews(exampleModel())
    expect(candidates.map((view) => `${view.kind}:${view.scope}`)).toEqual([
      'context:mini',
      'container:mini',
      'context:cli',
      'context:service',
      'component:main',
      'code:answers'
    ])
  })

  it('nimmt direkte Verbindungen und ihre Enden auf', () => {
    const container = derivableViews(exampleModel()).find((view) => view.kind === 'container')
    expect(container).toMatchObject({ members: ['chat', 'main', 'user', 'cli'], links: ['types', 'ipc', 'pass'] })
  })

  it('legt eine abgeleitete Sicht mit freier ID als geprüfte Änderung an', () => {
    const model = exampleModel()
    const candidate = derivableViews(model).find((view) => view.scope === 'cli')!
    const result = withDerivedView(model, candidate, 'Kontext · CLI')
    expect(result).not.toHaveProperty('refusal')
    expect(result.model.views.at(-1)).toMatchObject({
      id: 'auto-1',
      kind: 'context',
      scope: 'cli',
      title: 'Kontext · CLI'
    })
  })
})

describe('Vorschlag gegen die gebundene Fassung', () => {
  it('nennt die Sichten, deren Inhalt sich ändert, auch neue und entfernte', () => {
    const before = exampleModel()
    const main = before.elements.find((element) => element.id === 'main')!
    const renamed = {
      ...before,
      elements: before.elements.map((e) => (e.id === 'main' ? { ...main, label: 'Kern' } : e))
    }
    // Die Deployment-Sicht zeigt eine Instanz des Hauptprozesses.
    expect(affectedViews(before, renamed)).toEqual(['container', 'component', 'dynamic', 'deployment'])
    const fewer = { ...before, views: before.views.filter((view) => view.id !== 'code') }
    expect(affectedViews(before, fewer)).toEqual(['code'])
  })

  it('bleibt an Fassung und Ausgangsmodell gebunden und sammelt Änderungen', () => {
    const base = exampleModel()
    const user = base.elements[0]!
    const proposal = accepted(proposalOf(3, base), { op: 'element', element: { ...user, label: 'Nutzerin' } })
    expect(proposal).toMatchObject({ baseVersion: 3, edits: [{ op: 'element' }] })
    const state = proposalState(proposal, 3)
    expect(state).toMatchObject({ stale: false, affected: ['context', 'container', 'landscape'] })
    expect('model' in state && state.model.elements[0]?.label).toBe('Nutzerin')
  })

  it('nimmt eine abgewiesene Änderung nicht auf und meldet den Grund', () => {
    const proposal = proposalOf(1, exampleModel())
    const next = withEdit(proposal, { op: 'remove_element', id: 'mini' })
    expect(next).toEqual({
      proposal,
      refusal: { reason: 'invalid_input', path: '/elements/4/parent', rule: 'referenced' }
    })
  })

  it('ist veraltet, sobald eine neuere Fassung gezeigt wird, und gleicht erst auf Wunsch neu ab', () => {
    const base = exampleModel()
    const proposal = accepted(proposalOf(1, base), {
      op: 'element',
      element: { ...base.elements[0]!, label: 'Nutzerin' }
    })
    expect(proposalState(proposal, 2)).toMatchObject({ stale: true })
    const newer = { ...base, title: 'Neuer Titel' }
    const rebased = rebaseProposal(proposal, 2, newer)
    expect(rebased).toMatchObject({ proposal: { baseVersion: 2, base: newer } })
    const state = proposalState('proposal' in rebased ? rebased.proposal : proposal, 2)
    expect('model' in state && [state.model.title, state.model.elements[0]?.label]).toEqual(['Neuer Titel', 'Nutzerin'])
  })

  it('meldet beim Abgleich die erste Änderung, die auf der neuen Fassung nicht mehr passt', () => {
    const base = exampleModel()
    const proposal = accepted(proposalOf(1, base), { op: 'remove_view', id: 'code' })
    const newer = { ...base, views: base.views.filter((view) => view.id !== 'code') }
    expect(rebaseProposal(proposal, 2, newer)).toEqual({
      refusal: { reason: 'invalid_input', path: '/views', rule: 'unknown_target' },
      applied: 0
    })
  })
})

describe('Grund einer gescheiterten Übernahme', () => {
  it('bleibt in der geschlossenen Menge; ein fremder Grund ist other', () => {
    expect(adoptReasonOf('conflict')).toBe('conflict')
    expect(adoptReasonOf('invalid_input')).toBe('invalid_input')
    expect(adoptReasonOf('not-open')).toBe('other')
  })
})
