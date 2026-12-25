/**
 * Formfehler einer Diagrammdatei: Regel, Stelle und, wo es eine feste Auswahl gibt, was dort erlaubt ist. So behebt der
 * Agent sie, ohne das Schema zu kennen.
 */
import type * as v from 'valibot'
import { inputBreach } from '../interactions/reasons'
import { asObject } from '../util/as-object'
import { diagramProblem, type DiagramProblem } from './diagram-type'

/** Das Schema unter `key`: Feld eines Objekts, Eintrag einer Liste oder Wert eines Verzeichnisses. */
function schemaUnder(schema: unknown, key: string): unknown {
  const { wrapped, entries, item, value } = asObject(schema)
  return wrapped === undefined ? (asObject(entries)[key] ?? item ?? value) : schemaUnder(wrapped, key)
}

/** Der erste Formfehler; bei einem fremden Feld mit den erlaubten Feldern, bei einer Auswahl mit ihren Werten. */
export function formProblem(schema: unknown, issues: readonly v.BaseIssue<unknown>[]): DiagramProblem {
  const { path = '', rule = 'invalid_value' } = inputBreach(issues)
  const keys = (issues[0]?.path ?? []).map(({ key }) => String(key))
  if (rule === 'unknown_field') {
    const { entries } = asObject(keys.slice(0, -1).reduce(schemaUnder, schema))
    return { ...diagramProblem(path, rule), field: keys.at(-1) ?? '', allowed: Object.keys(asObject(entries)) }
  }
  const at = asObject(keys.reduce(schemaUnder, schema))
  const { options, literal } = 'wrapped' in at ? asObject(at['wrapped']) : at
  const allowed = Array.isArray(options) ? options.map(String) : typeof literal === 'string' ? [literal] : undefined
  return { ...diagramProblem(path, rule), ...(rule === 'allowed_value' && allowed && { allowed }) }
}
