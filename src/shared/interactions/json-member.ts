/**
 * Ein Mitglied einer JSON-Konfiguration setzen (agent-driven-interactions/38, Q45): die Rechnung für Vorschau und
 * Übernahme der Art `config`. Rein, ohne Dateisystem.
 *
 * - Nur die Stelle `pointer` ändert sich; fehlende Objekte auf dem Weg entstehen, die Reihenfolge der übrigen
 *   Mitglieder bleibt. Steht dort schon derselbe Wert, kommt der Text unverändert zurück: Eine Wiederholung schreibt
 *   nichts und legt keinen zweiten Eintrag an.
 * - Eine fehlende oder leere Datei ist ein leeres Objekt. Text, der kein JSON-Objekt ist, oder ein Wert auf dem Weg,
 *   der kein Objekt ist, wird nicht überschrieben (`not-object`); ungültiges JSON ist `not-json`.
 * - Einrückung (Leerzeichen oder Tabulator) und Zeilenende folgen dem vorhandenen Text, sonst zwei Leerzeichen und LF;
 *   am Ende steht ein Zeilenumbruch.
 */
import { isRecord } from '../util/as-object'
import { sameJson } from './canonical-json'
import { pointerNames } from './document-target'

export type JsonMemberProblem = 'not-json' | 'not-object'

/** Die Einrückung der ersten eingerückten Zeile; sonst zwei Leerzeichen. */
function indentOf(text: string): string {
  const found = /\n([ \t]+)\S/.exec(text)
  return found?.[1] ?? '  '
}

function parsed(text: string | undefined): Record<string, unknown> | JsonMemberProblem {
  if (text === undefined || text.trim() === '') return {}
  try {
    const value: unknown = JSON.parse(text)
    return isRecord(value) ? value : 'not-object'
  } catch {
    return 'not-json'
  }
}

/** Das Objekt an `names` in `root`, fehlende entstehen; ein Wert, der kein Objekt ist, hält auf. */
function holderOf(root: Record<string, unknown>, names: readonly string[]): Record<string, unknown> | undefined {
  let holder = root
  for (const name of names) {
    const next = Object.hasOwn(holder, name) ? holder[name] : undefined
    if (next === undefined) {
      const created: Record<string, unknown> = {}
      holder[name] = created
      holder = created
    } else if (isRecord(next)) holder = next
    else return undefined
  }
  return holder
}

/** Der Wert an `pointer`; `undefined`, wenn er fehlt oder der Weg kein Objekt ist. */
export function memberOf(text: string | undefined, pointer: string): unknown {
  const root = parsed(text)
  if (typeof root === 'string') return undefined
  let value: unknown = root
  for (const name of pointerNames(pointer)) {
    if (!isRecord(value) || !Object.hasOwn(value, name)) return undefined
    value = value[name]
  }
  return value
}

/** Der Text mit `value` an `pointer`, oder warum die Datei so nicht geändert wird. */
export function withMember(
  text: string | undefined,
  pointer: string,
  value: unknown
): string | { problem: JsonMemberProblem } {
  const root = parsed(text)
  if (typeof root === 'string') return { problem: root }
  const existing = memberOf(text, pointer)
  if (text !== undefined && existing !== undefined && sameJson(existing, value)) return text
  const names = pointerNames(pointer)
  const holder = holderOf(root, names.slice(0, -1))
  const last = names.at(-1)
  if (!holder || last === undefined) return { problem: 'not-object' }
  holder[last] = value
  const eol = text?.includes('\r\n') ? '\r\n' : '\n'
  const body = JSON.stringify(root, null, text ? indentOf(text) : '  ')
  return body.replaceAll('\n', eol) + eol
}
