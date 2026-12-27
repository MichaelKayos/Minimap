/**
 * Manuelle Wiederverknüpfung einer Arbeitskopie (M15, Ticket 57; offener Punkt aus 49, D31,
 * Forschung 48). Ist die Zuordnung unklar (`moved`, `path-reused`), wählt der Nutzer ausdrücklich
 * ein bekanntes Projekt oder ein neues; nie automatisch. Ein unlesbarer Git-Ordner liefert keine
 * Fakten und lässt sich nicht verknüpfen.
 */
import * as v from 'valibot'
import { UNCLEAR_CAUSES } from './model'

const id = v.pipe(v.string(), v.uuid())
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/**
 * Ein Projekt zur Wahl: der zuletzt bekannte Pfad einer Arbeitskopie (sonst der des Git-Ordners),
 * die Zahl seiner Stände und ob es zum unklaren Befund gehört (`suggested`, steht zuerst).
 */
const projectChoiceSchema = v.object({
  projectId: id,
  path: v.string(),
  contexts: count,
  suggested: v.boolean()
})
export type ProjectChoice = v.InferOutput<typeof projectChoiceSchema>

export const relinkChoicesSchema = v.object({
  cause: v.picklist(UNCLEAR_CAUSES),
  projects: v.array(projectChoiceSchema)
})
export type RelinkChoices = v.InferOutput<typeof relinkChoicesSchema>

/** Das gewählte Ziel: ein bekanntes Projekt oder ein neues. */
export const relinkTargetSchema = v.variant('kind', [
  v.object({ kind: v.literal('project'), projectId: id }),
  v.object({ kind: v.literal('new') })
])
export type RelinkTarget = v.InferOutput<typeof relinkTargetSchema>
