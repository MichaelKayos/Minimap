/**
 * Zuordnung von Arbeitsständen und Arbeitskopien (M15, Ticket 75; D46, ADR 0032, Forschung 48).
 * Eine Zuordnung verbindet einen Stand mit einer konkreten Arbeitskopie über deren stabile ID aus
 * der Projektbindung (49, 57), nie über Pfad oder Branch. Sie ist optional und wechselseitig: Ein
 * Stand kann ohne, mit einer oder mehreren Arbeitskopien bestehen, eine Arbeitskopie ebenso.
 * Besitzer, Ticketstatus, Lebenszyklus und Rechte bleiben unberührt; die Zuordnung verleiht keinen
 * Dateizugriff und wechselt keinen Arbeitsordner.
 *
 * Ein Index für beide Leserichtungen: Der Bestand liefert alle Paare des Projekts; Editor und
 * Worktree-Ansicht lesen daraus ihre Richtung, so widersprechen sich die Listen nie.
 */
import * as v from 'valibot'
import { lifecycleStateSchema } from './lifecycle'

/** Höchstens so viele Arbeitskopien je Stand. */
export const ASSIGNMENT_LIMITS = { perContext: 50, path: 4096 } as const

const id = v.pipe(v.string(), v.uuid())
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const path = v.pipe(v.string(), v.nonEmpty(), v.maxLength(ASSIGNMENT_LIMITS.path))

/**
 * Wie die zugeordnete Arbeitskopie heute aussieht: `present` derselbe Ordner am bekannten Pfad,
 * `missing` der Ordner fehlt (entfernter Worktree), `replaced` am Pfad liegt ein anderer Ordner
 * (neue Kopie am alten Ort; sie erbt nichts), `unknown` nicht prüfbar.
 */
const ASSIGNMENT_STATUSES = ['present', 'missing', 'replaced', 'unknown'] as const
type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]

/** Ein gespeichertes Paar mit Titel und Zustand des Stands und dem zuletzt bekannten Ort der Kopie. */
export const storedAssignmentSchema = v.object({
  contextId: id,
  checkoutId: id,
  path,
  /** Die physische Identität des Ordners beim Zuordnen oder letzten Wiederverknüpfen. */
  folder: v.pipe(v.string(), v.nonEmpty()),
  title: v.string(),
  state: lifecycleStateSchema,
  created: stamp
})
export type StoredAssignment = v.InferOutput<typeof storedAssignmentSchema>

/** Ein Paar, wie das Fenster es sieht; `here`: die Arbeitskopie ist der Ordner dieses Fensters. */
export const assignmentSchema = v.object({
  contextId: id,
  checkoutId: id,
  path,
  title: v.string(),
  state: lifecycleStateSchema,
  created: stamp,
  status: v.picklist(ASSIGNMENT_STATUSES),
  here: v.boolean()
})
export type Assignment = v.InferOutput<typeof assignmentSchema>

/** Was sich heute am Pfad beobachten lässt: kein Ordner, nicht lesbar oder seine Identität. */
export type ObservedFolder = { kind: 'none' } | { kind: 'unreadable' } | { kind: 'folder'; folder: string }

/** Der Zustand aus gespeicherter und heute beobachteter Identität; geraten wird nie. */
export function assignmentStatus(stored: string, now: ObservedFolder): AssignmentStatus {
  if (now.kind === 'none') return 'missing'
  if (now.kind === 'unreadable') return 'unknown'
  return now.folder === stored ? 'present' : 'replaced'
}

export const assignmentPathSchema = path
