/**
 * Die Grenze der Markierungen einer Frage (agent-driven-interactions/18): Markierungen und Kommentare an Zeilen
 * sind Ereignisse `feedback`. Über der Grenze lehnt der Rahmen eine weitere ab (`limit_exceeded`), statt still die
 * älteste, etwa eine verwaiste, aus der Liste zu nehmen; verwaiste Markierungen bleiben so auffindbar.
 */
import type { Interaction } from './interaction'
import { refuse, type Refusal } from './reasons'

/** So viele Markierungen hat eine Frage höchstens. */
export const MAX_ANNOTATIONS = 100

/** Ob eine weitere Markierung `eventId` über der Grenze läge; dieselbe `eventId` noch einmal ist eine Wiederholung. */
export function annotationLimit(interaction: Interaction, eventId: string): Refusal<'limit_exceeded'> | undefined {
  const marks = interaction.events.filter((event) => event.kind === 'feedback')
  if (marks.length < MAX_ANNOTATIONS || marks.some((event) => event.eventId === eventId)) return undefined
  return refuse('limit_exceeded', '/eventId')
}
