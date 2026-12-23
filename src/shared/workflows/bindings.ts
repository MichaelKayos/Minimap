import * as v from 'valibot'
import { replaceOnce } from '../template-variables/replace'

/** Eine Quelle mit Feldname, nie ein Objektzugriff. Startfelder und Variablen nutzen start bzw. vars. */
export const referenceSchema = v.pipe(v.string(), v.regex(/^[\w:-]+\.[a-zA-Z_][\w-]*$/u))

/** Nur doppelte Klammern sind Platzhalter. Ein unvollständiges Paar ist kein gültiger Entwurfstext für den Start. */
export function templateReferences(text: string): string[] | undefined {
  const tokens = text.split(/(\{\{|\}\})/u)
  const names: string[] = []
  for (let i = 1; i < tokens.length; i += 4) {
    const name = tokens[i + 1]?.trim()
    if (tokens[i] !== '{{' || tokens[i + 2] !== '}}' || !v.is(referenceSchema, name)) return undefined
    names.push(name)
  }
  return names
}

/** Der Wert einer Quelle (`start.*`, `vars.*`, Ausgabe eines Knotens) oder warum es keinen gibt. */
type ReferenceValue = { value: string } | { reason: 'unknown' | 'invalid' }

/**
 * Füllt die Platzhalter `{{quelle.feld}}` eines Knotens über die eine Ersetzung (`replaceOnce`, cli-aufrufe/35);
 * Vorschau und Start nehmen diese Funktion, jede mit ihrem Resolver. Unbekannt heißt kein Start: Der erste
 * Platzhalter ohne Wert gibt seinen Grund, ein unvollständiges Paar `syntax`. Vorlagenvariablen gelten hier nicht.
 */
export function fillReferences(
  text: string,
  resolve: (reference: string) => ReferenceValue
): { text: string } | { reason: 'syntax' | 'unknown' | 'invalid' } {
  const names = templateReferences(text)
  if (!names) return { reason: 'syntax' }
  const values = new Map<string, string>()
  for (const name of names) {
    const found = resolve(name)
    if ('reason' in found) return found
    values.set(name, found.value)
  }
  return { text: replaceOnce(text, /\{\{([^{}]*)\}\}/gu, (name) => ({ value: values.get(name.trim()) ?? '' })) }
}

const scalar = v.pipe(v.string(), v.parseJson(), v.union([v.string(), v.boolean(), v.pipe(v.number(), v.finite())]))
const operators = v.picklist(['==', '!=', '<', '>', '<=', '>='])

/** Genau ein typisierter Vergleich mit einem JSON-Skalar. Keine Verkettung und keine Funktionsaufrufe. */
export function parseCondition(text: string) {
  if (text.length > 1024) return undefined
  const parts = /^([^\s!=<>]+)\s*(==|!=|<=|>=|<|>)\s*(.+)$/u.exec(text.trim())
  if (!parts) return undefined
  const [, reference, operator, raw] = parts
  if (!v.is(referenceSchema, reference) || !v.is(operators, operator)) return undefined
  const value = v.safeParse(scalar, raw)
  if (!value.success) return undefined
  if (typeof value.output !== 'number' && operator !== '==' && operator !== '!=') return undefined
  return { reference, operator, value: value.output }
}

function compare(left: number, operator: string, right: number): boolean {
  switch (operator) {
    case '<':
      return left < right
    case '>':
      return left > right
    case '<=':
      return left <= right
    default:
      return left >= right
  }
}

/** Ein fehlender oder falsch typisierter Wert lässt auch einen Ungleichheitsvergleich nicht passieren. */
export function evaluateCondition(
  text: string,
  values: ReadonlyMap<string, unknown>
): { matches: boolean } | { reason: 'invalidCondition' | 'invalidReference' | 'typeMismatch' } {
  const parsed = parseCondition(text)
  if (!parsed) return { reason: 'invalidCondition' }
  const { reference, operator, value } = parsed
  if (!values.has(reference)) return { reason: 'invalidReference' }
  const left = values.get(reference)
  if (typeof left !== typeof value) return { reason: 'typeMismatch' }
  if (typeof left === 'number' && !Number.isFinite(left)) return { reason: 'typeMismatch' }
  if (operator === '==') return { matches: left === value }
  if (operator === '!=') return { matches: left !== value }
  if (typeof left !== 'number' || typeof value !== 'number') return { reason: 'typeMismatch' }
  return { matches: compare(left, operator, value) }
}
