/**
 * Die kopierten Zeilen am Anfang einer Abzweigung (`--fork-session`, kosten/02
 * und kosten/12). Claude Code kopiert den Verlauf des Ursprungs mit gleicher
 * `uuid` und gleichem Zeitstempel in die neue Datei, gleich hinter `derived-from`.
 * Nur kopierte `assistant`-Zeilen tragen `requestSessionId`; kopierte `user`-,
 * `attachment`- und `system`-Zeilen sehen aus wie eigene. Darum gilt in einer
 * Abzweigung, bis die erste eigene Antwort oder `cost-state` kommt: Jede Zeile
 * mit `uuid` vor einer kopierten Antwort ist kopiert. Zeilen nach der letzten
 * kopierten Antwort (etwa ihr `turn_duration`) sind kopiert bis zur ersten
 * Eingabe des Nutzers; ab da gehören sie der Abzweigung. Bis das entschieden
 * ist, hält der Leser sie zurück und liest sie beim nächsten Mal noch einmal.
 * Zeilen ohne `uuid` (`api-request-route`, `queue-operation`) schreibt die
 * Abzweigung selbst.
 */
import * as v from 'valibot'
import { orUndefined } from '../util/lenient'
import type { ParsedLine } from './usage-line'

/**
 * Was eine Zeile während der Kopie entscheidet: `copied` (eine kopierte Antwort:
 * alles davor war kopiert), `own` (die erste eigene Antwort oder `cost-state`:
 * die Kopie ist vorbei) oder `hold` (noch offen).
 */
type CopyStep = 'copied' | 'own' | 'hold'

export function copyStep(parsed: ParsedLine | undefined): CopyStep {
  if (parsed?.copied) return 'copied'
  if (parsed && (parsed.json['type'] === 'assistant' || parsed.facts.cost)) return 'own'
  return 'hold'
}

/**
 * Die zurückgehaltenen Zeilen, die der Abzweigung gehören, in ihrer Reihenfolge.
 * Bei `copied` sind es nur die ohne `uuid`; bei `own` dazu alle ab der ersten
 * Eingabe des Nutzers.
 */
export function ownOfHeld(held: readonly (ParsedLine | undefined)[], step: 'copied' | 'own'): ParsedLine[] {
  const lines = held.filter((line) => line !== undefined)
  const from = step === 'own' ? lines.findIndex(startsOwnTurn) : -1
  return lines.filter((line, index) => !hasUuid(line) || (from !== -1 && index >= from))
}

function hasUuid({ json }: ParsedLine): boolean {
  return typeof json['uuid'] === 'string'
}

const userSchema = v.object({
  type: v.literal('user'),
  message: v.object({ content: orUndefined(v.unknown()) })
})
const blockSchema = v.object({ type: v.string() })

/** Eine Eingabe des Nutzers, kein Werkzeug-Ergebnis: Mit ihr beginnt der erste eigene Turn. */
function startsOwnTurn({ json }: ParsedLine): boolean {
  const line = v.safeParse(userSchema, json)
  if (!line.success) return false
  const content = line.output.message.content
  if (!Array.isArray(content)) return true
  return !content.some((block: unknown) => {
    const kind = v.safeParse(blockSchema, block)
    return kind.success && kind.output.type === 'tool_result'
  })
}
