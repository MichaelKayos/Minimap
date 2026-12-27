// Ticket 51: Bearbeitung eines C4-Modells als geprüfte Kopie. Jede Änderung prüft die ganze Kandidatenfassung;
// scheitert sie, bleibt das vorige Modell mit Stelle und Regel. Stabile IDs: Eine Umbenennung wirkt in jeder Sicht,
// die das Element zeigt. Ein noch referenziertes Element oder eine benutzte Beziehung lässt sich nicht entfernen.
import { describe, expect, it } from 'vitest'
import { applyC4Edit, applyC4Edits, C4_EDIT_RULES, type C4Edit } from '@src/shared/interactions/c4/edit'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import { startC4Model } from '@src/shared/interactions/c4/start'
import type { C4Model } from '@src/shared/interactions/c4/model'
import { exampleModel } from './c4.testutil'

const words = {
  title: 'Mein System',
  person: 'Nutzer',
  personTask: 'Verwendet das System.',
  system: 'Anwendung',
  systemTask: 'Erfüllt die Aufgabe.',
  action: 'verwendet',
  protocol: 'UI',
  view: 'Systemkontext'
}

/** Das Modell nach den Änderungen; scheitert der Test, wenn eine abgewiesen wird. */
function edited(base: C4Model, edits: readonly C4Edit[]): C4Model {
  const result = applyC4Edits(base, edits)
  if ('refusal' in result) throw new Error(`abgewiesen: ${result.refusal.rule} an ${result.refusal.path}`)
  return result.model
}

const building: C4Edit[] = [
  { op: 'element', element: { id: 'admin', kind: 'person', label: 'Betrieb', description: 'Pflegt die Abrechnung.' } },
  { op: 'element', element: { id: 'billing', kind: 'system', label: 'Abrechnung', description: 'Stellt Rechnungen.' } },
  {
    op: 'element',
    element: {
      id: 'web',
      kind: 'container',
      label: 'Web',
      description: 'Oberfläche.',
      technology: 'Vue',
      parent: 'billing'
    }
  },
  {
    op: 'element',
    element: {
      id: 'db',
      kind: 'container',
      label: 'Datenbank',
      description: 'Rechnungen.',
      technology: 'SQLite',
      parent: 'billing'
    }
  },
  { op: 'relation', relation: { id: 'store', from: 'web', to: 'db', label: 'speichert Rechnung', protocol: 'SQL' } },
  { op: 'relation', relation: { id: 'manage', from: 'admin', to: 'web', label: 'pflegt', protocol: 'HTTPS' } },
  {
    op: 'view',
    view: {
      id: 'billing-containers',
      kind: 'container',
      title: 'Container der Abrechnung',
      scope: 'billing',
      members: ['admin', 'web', 'db'],
      links: ['manage', 'store']
    }
  }
]

describe('C4-Bearbeitung: Modell aufbauen', () => {
  it('beginnt mit Person, System, Verbindung und Kontextsicht', () => {
    const start = startC4Model(words)
    expect(start).toMatchObject({
      title: 'Mein System',
      elements: [{ kind: 'person' }, { kind: 'system' }],
      relations: [{ from: 'user', to: 'app' }],
      views: [{ kind: 'context', scope: 'app', members: ['user', 'app'], links: ['use'] }]
    })
    expect(applyC4Edits(start, [])).not.toHaveProperty('refusal')
  })

  it('erzeugt Person, System, zwei Container, eine Verbindung und eine neue Sicht', () => {
    const model = edited(startC4Model(words), building)
    const view = resolveC4View(model, 'billing-containers')
    expect(view?.elements.map((item) => item.element.id)).toEqual(['admin', 'web', 'db'])
    expect(view?.elements.find((item) => item.element.id === 'web')?.boundary?.id).toBe('billing')
    expect(view?.links.map((link) => link.relation.id)).toEqual(['manage', 'store'])
  })

  it('ändert die Reihenfolge eines Ablaufs nach Stelle, auch bei wiederholter Beziehung', () => {
    const base = exampleModel()
    const repeated = edited(base, [
      { op: 'view', view: { ...base.views[5]!, links: ['invoke', 'bind', 'deliver', 'write', 'invoke'] } }
    ])
    const moved = edited(repeated, [{ op: 'move_step', viewId: 'dynamic', from: 3, to: 0 }])
    const steps = resolveC4View(moved, 'dynamic')?.links.map((link) => [link.step, link.relation.id])
    expect(steps).toEqual([
      [1, 'write'],
      [2, 'invoke'],
      [3, 'bind'],
      [4, 'deliver'],
      [5, 'invoke']
    ])
  })

  it('weist eine Verschiebung außerhalb der Schritte ab und lässt das Modell', () => {
    const base = exampleModel()
    const result = applyC4Edit(base, { op: 'move_step', viewId: 'dynamic', from: 0, to: 9 })
    expect(result).toEqual({
      model: base,
      refusal: { reason: 'invalid_input', path: '/views/5/links/9', rule: 'unknown_step' }
    })
  })
})

describe('C4-Bearbeitung: Umbenennen und Entfernen', () => {
  it('benennt ein Element um; jede Sicht mit diesem Element zeigt den neuen Namen', () => {
    const base = exampleModel()
    const main = base.elements.find((element) => element.id === 'main')!
    const model = edited(base, [{ op: 'element', element: { ...main, label: 'Kern' } }])
    const showing = model.views.filter((view) => view.members.includes('main') || view.scope === 'main')
    expect(showing.map((view) => view.id)).toEqual(['container', 'component', 'dynamic'])
    for (const view of showing) {
      const resolved = resolveC4View(model, view.id)!
      const label = resolved.elements.find((item) => item.element.id === 'main')?.element.label
      const boundary = resolved.elements.find((item) => item.boundary?.id === 'main')?.boundary?.label
      expect(label ?? boundary).toBe('Kern')
    }
    const deployment = resolveC4View(model, 'deployment')!
    expect(deployment.elements.find((item) => item.instanceOf?.id === 'main')?.instanceOf?.label).toBe('Kern')
  })

  it('weist das Entfernen eines Elements ab, solange eine Sicht es zeigt', () => {
    const base = exampleModel()
    const ghost = { id: 'ghost', kind: 'system' as const, label: 'Altsystem', description: 'Wird abgelöst.' }
    const shown = edited(base, [
      { op: 'element', element: ghost },
      { op: 'view', view: { ...base.views[4]!, members: [...base.views[4]!.members, 'ghost'] } }
    ])
    expect(applyC4Edit(shown, { op: 'remove_element', id: 'ghost' })).toEqual({
      model: shown,
      refusal: { reason: 'invalid_input', path: '/views/4/members/4', rule: 'referenced' }
    })
  })

  it('nennt zuerst die Beziehung, die ein Element noch verbindet', () => {
    const base = exampleModel()
    expect(applyC4Edit(base, { op: 'remove_element', id: 'user' })).toMatchObject({
      refusal: { path: '/relations/0/from', rule: 'referenced' }
    })
  })

  it('weist das Entfernen einer Grenze mit Inhalt und einer benutzten Beziehung ab', () => {
    const base = exampleModel()
    const unused = edited(base, [{ op: 'remove_view', id: 'code' }])
    expect(applyC4Edit(unused, { op: 'remove_element', id: 'answers' })).toMatchObject({
      refusal: { path: '/elements/9/parent', rule: 'referenced' }
    })
    expect(applyC4Edit(base, { op: 'remove_relation', id: 'asks' })).toMatchObject({
      refusal: { path: '/views/0/links/0', rule: 'referenced' }
    })
  })

  it('entfernt ein Element, nachdem seine Verweise aufgelöst sind', () => {
    const base = exampleModel()
    const landscape = base.views[4]!
    const model = edited(base, [
      { op: 'view', view: { ...landscape, members: ['user', 'mini', 'cli'], links: ['asks', 'hands'] } },
      { op: 'remove_relation', id: 'model' },
      { op: 'remove_element', id: 'service' }
    ])
    expect(model.elements.some((element) => element.id === 'service')).toBe(false)
  })

  it('nennt eine unbekannte ID beim Entfernen als eigene Regel', () => {
    const base = exampleModel()
    expect(applyC4Edit(base, { op: 'remove_view', id: 'fehlt' })).toEqual({
      model: base,
      refusal: { reason: 'invalid_input', path: '/views', rule: 'unknown_target' }
    })
  })

  it('weist eine Änderung ab, die das Modell ungültig macht, und behält das vorige', () => {
    const base = exampleModel()
    const chat = base.elements.find((element) => element.id === 'chat')!
    const result = applyC4Edit(base, { op: 'element', element: { ...chat, parent: 'cli', technology: 'Vue' } })
    expect(result).toEqual({
      model: base,
      refusal: { reason: 'invalid_input', path: '/views/1/members/1', rule: 'outside_boundary' }
    })
  })

  it('hält bei mehreren Änderungen an der ersten abgewiesenen an', () => {
    const base = exampleModel()
    const result = applyC4Edits(base, [
      { op: 'element', element: { ...base.elements[0]!, label: 'Nutzerin' } },
      { op: 'remove_element', id: 'mini' }
    ])
    expect(result).toMatchObject({ model: base, refusal: { rule: 'referenced' }, applied: 1 })
  })

  it('führt jede Regel der Bearbeitung als eigenes Wort', () => {
    expect(C4_EDIT_RULES).toEqual(['referenced', 'unknown_target', 'unknown_step'])
  })
})

describe('C4-Bearbeitung: Ersetzen', () => {
  it('ersetzt das Modell nur durch eine geprüfte Fassung', () => {
    const base = exampleModel()
    const start = startC4Model(words)
    expect(applyC4Edit(base, { op: 'replace', model: start })).toMatchObject({ model: start })
    const broken = { ...start, views: [] }
    expect(applyC4Edit(base, { op: 'replace', model: broken })).toEqual({
      model: base,
      refusal: { reason: 'invalid_input', path: '/views', rule: 'form' }
    })
  })
})
