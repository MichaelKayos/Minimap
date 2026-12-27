/**
 * Session-IDs für Tests (architecture/102): erzeugt über das Schema, so wie an den
 * Rändern der App, nie mit `as`. Ein Text, der keine ID ist (leer, zu lang),
 * wirft: Dann sind die Testdaten falsch.
 */
import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../src/shared/brands'
import { attachIdFrom, type AttachId } from '../../src/shared/claude/claude-cli'

export function sid(text: string): SessionId {
  return v.parse(sessionIdSchema, text)
}

/** Mehrere IDs auf einmal, in derselben Folge. */
export function sids(...texts: string[]): SessionId[] {
  return texts.map(sid)
}

/** Eine kurze ID für Tests, über `attachIdFrom` wie an den Rändern der App; ein ungültiger Text wirft. */
export function aid(text: string): AttachId {
  const made = attachIdFrom(text)
  if (made === undefined) throw new Error(`Keine kurze ID: ${text}`)
  return made
}
