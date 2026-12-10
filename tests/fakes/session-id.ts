/**
 * Session-IDs für Tests (technik/186): erzeugt über das Schema, so wie an den
 * Rändern der App, nie mit `as`. Ein Text, der keine ID ist (leer, zu lang),
 * wirft: Dann sind die Testdaten falsch.
 */
import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../src/shared/brands'

export function sid(text: string): SessionId {
  return v.parse(sessionIdSchema, text)
}

/** Mehrere IDs auf einmal, in derselben Folge. */
export function sids(...texts: string[]): SessionId[] {
  return texts.map(sid)
}
