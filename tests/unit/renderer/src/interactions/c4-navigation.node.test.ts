// Ticket 50: Navigation durch die C4-Sichten. Vom Kontext über Container und Komponenten zum Code und mit dem
// Verlauf zurück zur Ausgangssicht; Auswahl und Zoom liegen im Ansichtszustand, das Modell bleibt unberührt.
// Die Textalternative nennt dieselben gerichteten Verbindungen und Namen wie die aufgelöste Sicht.
import { describe, expect, it } from 'vitest'
import {
  backView,
  childViewOf,
  historyOf,
  openView,
  selectElement,
  startView,
  zoomBy
} from '@src/renderer/src/interactions/c4-navigation'
import { sourceOf, textAlternativeOf } from '@src/renderer/src/interactions/c4-text'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import { exampleModel } from '../../../shared/interactions/c4/c4.testutil'

const resolved = (viewId: string) => resolveC4View(exampleModel(), viewId)!

describe('C4-Navigation', () => {
  it('beginnt im Kontext und gelangt über drei Ebenen zum Code und zurück zur Ausgangssicht', () => {
    const model = exampleModel()
    const before = structuredClone(model)
    let nav = startView(model)
    expect(nav.viewId).toBe('context')
    nav = selectElement(nav, 'mini')
    const path = [
      ['mini', 'container'],
      ['main', 'component'],
      ['answers', 'code']
    ] as const
    for (const [element, child] of path) {
      const next = childViewOf(model, resolveC4View(model, nav.viewId)!, element)
      expect(next?.id).toBe(child)
      nav = openView(selectElement(nav, element), child)
    }
    expect(nav.viewId).toBe('code')
    expect(historyOf(nav)).toEqual(['context', 'container', 'component'])
    expect(nav.selectedId).toBeUndefined()
    nav = backView(backView(backView(nav)))
    // Zurück an der Ausgangssicht mit der Auswahl von dort.
    expect(nav).toMatchObject({ viewId: 'context', visits: [], selectedId: 'mini' })
    expect(model).toEqual(before)
  })

  it('springt aus einem Ablauf zurück in die Sicht, aus der der Nutzer kam, nicht in eine Elternsicht', () => {
    let nav = openView(startView(exampleModel()), 'landscape')
    nav = openView(nav, 'dynamic')
    expect(backView(nav).viewId).toBe('landscape')
    expect(backView(backView(nav)).viewId).toBe('context')
    expect(backView(startView(exampleModel())).viewId).toBe('context')
  })

  it('kennt keine tiefere Sicht für ein Element ohne eigene Ebene', () => {
    expect(childViewOf(exampleModel(), resolved('context'), 'user')).toBeUndefined()
    expect(childViewOf(exampleModel(), resolved('code'), 'entry')).toBeUndefined()
  })

  it('hält den Zoom in festen Grenzen und unabhängig von der Sicht', () => {
    let nav = startView(exampleModel())
    for (let step = 0; step < 10; step++) nav = zoomBy(nav, 1)
    expect(nav.zoom).toBe(2)
    nav = openView(nav, 'container')
    expect(nav.zoom).toBe(2)
    for (let step = 0; step < 10; step++) nav = zoomBy(nav, -1)
    expect(nav.zoom).toBe(0.5)
  })
})

describe('C4-Textalternative', () => {
  it('nennt jede Verbindung der Sicht gerichtet mit Aktion und Protokoll, im Ablauf mit Schritt', () => {
    for (const view of exampleModel().views) {
      const shown = resolved(view.id)
      const text = textAlternativeOf(exampleModel(), shown)
      expect(text.links.map((link) => [link.from.label, link.to.label, link.label, link.protocol])).toEqual(
        shown.links.map(({ relation }) => {
          const label = (id: string) => exampleModel().elements.find((element) => element.id === id)?.label
          return [label(relation.from), label(relation.to), relation.label, relation.protocol]
        })
      )
    }
    expect(textAlternativeOf(exampleModel(), resolved('dynamic')).links.map((link) => link.step)).toEqual([1, 2, 3, 4])
  })

  it('gruppiert die Elemente nach ihrer Grenze in der Reihenfolge der Sicht', () => {
    const groups = textAlternativeOf(exampleModel(), resolved('component')).groups
    expect(groups.map((group) => [group.boundary?.id, group.elements.map((item) => item.element.id)])).toEqual([
      ['mini', ['chat']],
      ['main', ['route', 'answers', 'adapter']],
      [undefined, ['cli']]
    ])
  })

  it('nennt in der Deployment-Sicht die Instanzen mit ihrem Knoten und dem ausgeführten Container', () => {
    const groups = textAlternativeOf(exampleModel(), resolved('deployment')).groups
    expect(groups.map((group) => group.boundary?.label)).toEqual(['Electron', 'Arbeitsplatz'])
    expect(groups[0]?.elements.map((item) => item.instanceOf?.label)).toEqual(['Chat', 'Hauptprozess'])
  })
})

describe('C4-Belege', () => {
  it('liest Pfad und Zeile eines Belegs, ein Element ohne Beleg bleibt Annahme', () => {
    const element = (id: string) => exampleModel().elements.find((item) => item.id === id)!
    expect(sourceOf(element('route'))).toEqual({ path: 'src/main/ipc/routes/native.ts', line: 249 })
    expect(sourceOf(element('user'))).toBeUndefined()
  })
})
