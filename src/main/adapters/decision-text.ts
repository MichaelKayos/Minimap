/**
 * Die Antwort eines Agenten-Turns, den Minimap selbst liest (Codex, agent-inbox/17, und Ollama, agent-inbox/61). Das
 * Modell schreibt die Entscheidung als JSON; der laufende Text zeigt daraus nur `body`, damit im Gespräch kein JSON erscheint.
 */
import * as v from 'valibot'
import { turnDecisionSchema, type TurnDecision } from '../../shared/agent-provider'
import { asObject } from '../../shared/util/as-object'
import { parsedJson } from '../../shared/workflow/repo-config'

const START = /"body"\s*:\s*"/
/** Vollständige Zeichen einer JSON-Zeichenkette; ein angefangenes `\u` wartet auf den Rest. */
const CHARACTERS = /^(?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))+/

/** Der lesbare Text einer Nachricht, Stück für Stück: Prosa unverändert, von JSON nur `body`. */
export function readableText(): (delta: string) => string {
  let mode: 'unknown' | 'prose' | 'json' | 'body' | 'done' = 'unknown'
  let rest = ''
  return (delta) => {
    if (mode === 'prose') return delta
    if (mode === 'done') return ''
    rest += delta
    if (mode === 'unknown') {
      if (!rest.trim()) return ''
      mode = rest.trimStart().startsWith('{') ? 'json' : 'prose'
      if (mode === 'prose') return rest
    }
    if (mode === 'json') {
      const found = START.exec(rest)
      if (!found) return ''
      rest = rest.slice(found.index + found[0].length)
      mode = 'body'
    }
    const [text = ''] = CHARACTERS.exec(rest) ?? []
    rest = rest.slice(text.length)
    if (rest.startsWith('"')) mode = 'done'
    const read = parsedJson('"' + text + '"')
    return typeof read === 'string' ? read : ''
  }
}

/** Ohne die Pflichtfelder, die nicht zur Art gehören (`null`), und mit einem einzelnen Ziel als `target`. */
function plainDecision(value: unknown): unknown {
  const { targets, ...fields } = Object.fromEntries(Object.entries(asObject(value)).filter(([, item]) => item !== null))
  if (!Array.isArray(targets) || !targets.length) return fields
  const only: unknown = targets[0]
  return targets.length === 1 && fields['target'] === undefined ? { ...fields, target: only } : { ...fields, targets }
}

/** Die Entscheidung aus der letzten Nachricht des Turns; `undefined`, wenn sie nicht zum Vertrag passt. */
export function readDecision(text: string | undefined): TurnDecision | undefined {
  const read = v.safeParse(turnDecisionSchema, plainDecision(parsedJson(text ?? '')))
  return read.success ? read.output : undefined
}
