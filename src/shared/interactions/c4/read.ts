/**
 * C4-Modell lesen, ändern und als JSON tragen (Ticket 49). Erst die Form
 * (Valibot), dann die Fachregeln in fester Reihenfolge: IDs, Elemente,
 * Beziehungen, Sichten. Ein gültiges Modell kommt mit seinen Hinweisen zurück,
 * ein ungültiges als `invalid_input` mit Stelle und Regel.
 *
 * Eine Änderung prüft immer die ganze Kandidatenfassung; scheitert sie, bleibt
 * das vorige Modell unverändert (specs/gestaltung-c4.md, „Modellieren“).
 */
import * as v from 'valibot'
import { canonicalJson, jsonLength } from '../canonical-json'
import { duplicateIdProblem, elementProblem, relationProblem } from './element-rules'
import { c4Hints, type C4Hint } from './hints'
import { c4ModelSchema, problem, type C4Model, type C4Problem } from './model'
import { invalidInput } from '../reasons'
import { viewProblem } from './view-rules'

/** Größte Länge des Modells als JSON, wie im Vertragsentwurf. */
const MAX_JSON = 500_000

export interface C4Refusal extends C4Problem {
  reason: 'invalid_input'
}

type C4Read = { model: C4Model; hints: C4Hint[] } | C4Refusal

const refusal = ({ path, rule }: C4Problem): C4Refusal => ({ reason: 'invalid_input', path, rule })

function ruleProblem(model: C4Model): C4Problem | undefined {
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const relations = new Map(model.relations.map((relation) => [relation.id, relation]))
  return (
    duplicateIdProblem(model) ??
    elementProblem(model, elements) ??
    relationProblem(model, elements) ??
    viewProblem(model, { elements, relations })
  )
}

/** Ein Modell aus fremden Daten, geprüft in Form und Fachregeln. */
export function readC4Model(value: unknown): C4Read {
  const parsed = v.safeParse(c4ModelSchema, value)
  if (!parsed.success) return refusal(problem(invalidInput(parsed.issues).path ?? '', 'form'))
  const model = parsed.output
  if (jsonLength(model) > MAX_JSON) return refusal(problem('', 'too_large'))
  const found = ruleProblem(model)
  return found ? refusal(found) : { model, hints: c4Hints(model) }
}

/** Eine Änderung: die Kandidatenfassung oder das vorige Modell samt Grund. */
type C4Revision = { model: C4Model; hints: C4Hint[] } | { model: C4Model; refusal: C4Refusal }

/** Übernimmt `candidate` nur, wenn die ganze Fassung gültig ist; sonst bleibt `previous`. */
export function reviseC4Model(previous: C4Model, candidate: unknown): C4Revision {
  const read = readC4Model(candidate)
  return 'reason' in read ? { model: previous, refusal: read } : read
}

/** Das Modell als JSON: Schlüssel sortiert, Listen in ihrer Reihenfolge (IDs und Schrittfolge bleiben). */
export const c4ModelJson = (model: C4Model): string => canonicalJson(model)

/** Ein Modell aus JSON-Text; kein JSON ist `form` an der Wurzel. */
export function readC4ModelJson(text: string): C4Read {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return refusal(problem('', 'form'))
  }
  return readC4Model(value)
}
