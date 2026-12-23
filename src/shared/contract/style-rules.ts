/**
 * Vertrag der Übergabe der Designregeln einer beantworteten Stilauswahl ins Studio (agent-driven-interactions/48):
 * `preview` liest nur; Abbrechen heißt, `toStudio` nicht zu senden. `toStudio` ist ausdrücklich bestätigt und legt
 * einen neuen Prototyp in der Ablage der Umgebung des Fensters an. Den Text baut der Hauptprozess aus der gesendeten
 * Antwort, nie aus der Oberfläche. Ins Projekt geht der Entwurf über `interactions.adoptionPreview` und `adopt`
 * (Ticket 38). Eine Frage einer anderen Umgebung ist `unauthorized`.
 */
import * as v from 'valibot'
import { counterSchema, interactionIdSchema } from '../interactions/ids'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { request } from './define'
import { diffView } from './git'

const refused = v.object({ reason: v.picklist(INTERACTION_REASONS), path: v.optional(v.string()) })
const target = v.object({ interactionId: interactionIdSchema, version: counterSchema })

export const styleRules = {
  /** Ort der neuen Ablage und die neue `DESIGN.md` als Diff; ändert nichts. */
  preview: request('style-rules.preview', {
    in: target,
    out: v.union([v.object({ path: v.pipe(v.string(), v.maxLength(500)), diff: diffView }), refused]),
    reads: true
  }),
  /** Legt nach Bestätigung den Prototyp ohne Quelle mit der `DESIGN.md` an. */
  toStudio: request('style-rules.to-studio', {
    in: v.object({ ...target.entries, confirmed: v.literal(true) }),
    out: v.union([v.object({ prototypeId: v.pipe(v.string(), v.maxLength(200)) }), refused])
  })
}
