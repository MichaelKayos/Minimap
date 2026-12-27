// Ticket 49: das Beispiel architecture aus specs/mcp/quick.mjs als Fixture und eine kleine Änderung per JSON-Pointer.
import fixture from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { readC4Model } from '@src/shared/interactions/c4/read'
import type { C4Model } from '@src/shared/interactions/c4/model'
import { isRecord } from '@src/shared/util/as-object'

export interface Change {
  pointer: string
  value?: unknown
  remove?: boolean
}

export interface InvalidCase {
  name: string
  change: Change[]
  path: string
  rule: string
}

export const invalidCases: InvalidCase[] = fixture.invalid

/** Eine frische Kopie des Beispiels, ungeprüft. */
export const example = (): Record<string, unknown> => structuredClone(fixture.model)

/** Das Beispiel geprüft; scheitert der Test, wenn es ungültig ist. */
export function exampleModel(): C4Model {
  const read = readC4Model(example())
  if ('reason' in read) throw new Error(`Beispiel ungültig: ${read.rule} an ${read.path}`)
  return read.model
}

const keyOf = (part: string) => part.replaceAll('~1', '/').replaceAll('~0', '~')

const child = (holder: unknown, key: string): unknown =>
  Array.isArray(holder) ? holder[Number(key)] : isRecord(holder) ? holder[key] : undefined

/** Setzt oder entfernt den Wert am Pointer; `-` hängt an eine Liste an, eine Stelle einer Liste wird ersetzt. */
export function applyChange(target: unknown, { pointer, value, remove }: Change): void {
  const parts = pointer.split('/').slice(1).map(keyOf)
  const last = parts.pop() ?? ''
  const holder = parts.reduce(child, target)
  if (Array.isArray(holder)) {
    if (last === '-') holder.push(structuredClone(value))
    else holder[Number(last)] = structuredClone(value)
  } else if (isRecord(holder)) {
    if (remove) delete holder[last]
    else holder[last] = structuredClone(value)
  } else throw new Error(`Kein Ziel für ${pointer}`)
}

/** Das Beispiel mit allen Änderungen. */
export function changed(changes: readonly Change[]): Record<string, unknown> {
  const model = example()
  for (const change of changes) applyChange(model, change)
  return model
}
