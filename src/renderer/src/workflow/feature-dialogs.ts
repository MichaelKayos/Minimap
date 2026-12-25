/**
 * Regeln von „Feature bearbeiten“ und „Feature einstellen“ ohne Vue: ob
 * Eingaben ungespeichert sind, wann gespeichert und eingestellt werden darf,
 * was ein Ergebnis dem Dialog sagt und wie die Liste der betroffenen Tickets
 * gekürzt wird.
 */
import { fileProblemMessage } from '../errors/readable-error'
import { isOpenWork } from '../../../shared/workflow/board'
import type { Feature, FeatureEditResult, Ticket } from '../../../shared/workflow/model'
import type { FeatureMarkChanges } from '../../../shared/workflow/write-plan'

/** So viele Tickets stehen in der Liste von „Feature einstellen“, der Rest als „+N weitere“. */
export const SHOWN_TICKETS = 5

/**
 * Ungespeichert: Einstellen schlösse den Dialog und verwürfe die Eingaben.
 * `otherChanged`: ein anderes Feld des Dialogs (Epic, Markierungen) ist geändert.
 */
export function editDirty(
  feature: Pick<Feature, 'title' | 'description'> | undefined,
  title: string,
  description: string,
  otherChanged = false
): boolean {
  return !!feature && (title.trim() !== feature.title || description !== feature.description || otherChanged)
}

/** Darf gespeichert werden? Es braucht einen Namen und eine Änderung. */
export const canSaveEdit = (title: string, dirty: boolean, busy: boolean): boolean => !busy && !!title.trim() && dirty

/** Darf eingestellt werden? Nicht mit ungespeicherten Eingaben und nicht beim Schreiben. */
export const canSunset = (dirty: boolean, busy: boolean): boolean => !busy && !dirty

/** Wiederbeleben stellt die Tickets nur her, wenn es welche gibt und der Haken gesetzt ist. */
export const restoresTickets = (restorable: number, checked: boolean): boolean => restorable > 0 && checked

/** Was das Ergebnis des Speicherns dem Dialog sagt; der Text kommt aus dem Katalog. */
type EditEffect =
  | { kind: 'saved' }
  | { kind: 'writeFailed'; message: string }
  | { kind: 'changed' }
  | { kind: 'outside' }
  | { kind: 'gone' }

export function editEffect(result: FeatureEditResult): EditEffect {
  if (result.kind === 'saved') return { kind: 'saved' }
  if (result.kind === 'failed') return { kind: 'writeFailed', message: fileProblemMessage(result) }
  if (result.kind === 'changed') return { kind: 'changed' }
  return { kind: result.reason }
}

/** Die offenen Tickets, die das Einstellen trifft: die ersten `SHOWN_TICKETS` und die Zahl der übrigen. */
export function affectedTickets(tickets: readonly Ticket[]): { affected: Ticket[]; shown: Ticket[]; more: number } {
  const affected = tickets.filter(isOpenWork)
  const shown = affected.slice(0, SHOWN_TICKETS)
  return { affected, shown, more: affected.length - shown.length }
}

/**
 * Was „Feature bearbeiten“ schreibt: den Namen ohne Leerraum am Rand, gegen den
 * gelesenen Stand der `spec.md`; das Epic nur, wenn es sich geändert hat (fehlt
 * es, bleibt `epic:`, wie es ist; leer entfernt die Zeile). Ebenso die
 * Markierungen (workflow-board/62, workflows/87): `marks` nennt nur die geänderten.
 */
export function featureEditRequest(
  feature: Pick<Feature, 'id' | 'specHash'>,
  title: string,
  description: string,
  epic: { changed: boolean; id: string },
  marks: FeatureMarkChanges = {}
): { feature: string; hash: string; title: string; description: string; epic?: string } & FeatureMarkChanges {
  const request = { feature: feature.id, hash: feature.specHash, title: title.trim(), description }
  return { ...request, ...(epic.changed && { epic: epic.id }), ...marks }
}
