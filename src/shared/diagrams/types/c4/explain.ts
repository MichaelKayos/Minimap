/** Was an einer Stelle des Modells gültig wäre, damit der Agent einen Fehler ohne Raten behebt. */
import type { C4Element, C4Model, C4Problem } from '../../../interactions/c4/model'
import { diagramProblem, type DiagramProblem } from '../../diagram-type'

const idsOf = (list: readonly { id: string }[]): string[] => list.map(({ id }) => id)

/** Sicht und Mitglied, auf die ein Pfad `/views/<i>/members/<i>` zeigt. */
function memberAt(model: C4Model, path: string) {
  const [, , view, , member] = path.split('/')
  const shown = model.views[Number(view)]
  const id = shown?.members[Number(member)]
  return { view: shown, element: model.elements.find((element: C4Element) => element.id === id) }
}

/** Das Problem mit den gültigen Werten, bei einer Grenze mit der der Sicht und der des Teils. */
export function explained({ path, rule }: C4Problem, model: C4Model): DiagramProblem {
  const found = diagramProblem(path, rule)
  if (rule === 'unknown_endpoint' || rule === 'unknown_member' || rule === 'unknown_parent')
    return { ...found, allowed: idsOf(model.elements) }
  if (rule === 'unknown_relation') return { ...found, allowed: idsOf(model.relations) }
  if (rule !== 'outside_boundary' && rule !== 'hidden_link_end') return found
  const { view, element } = memberAt(model, path)
  if (rule === 'hidden_link_end') return { ...found, allowed: view?.members ?? [] }
  return { ...found, boundary: { view: view?.scope ?? '', part: element?.parent ?? '' } }
}
