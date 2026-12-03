/** Prüfungen, die mehrere Bereiche des Vertrags brauchen. */
import * as v from 'valibot'

/** Die volle ID einer Session. */
export const sessionId = v.pipe(v.string(), v.nonEmpty())

/** Zählt die Oberfläche selbst hoch, um Antworten zuzuordnen. */
export const requestId = v.pipe(v.number(), v.safeInteger())
