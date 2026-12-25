/**
 * Vertrag der Ansicht (agenten-zugriff/05): Jedes Fenster meldet, was es zeigt, und den Schalter
 * „Seite mitsenden“; der Hauptprozess hält den letzten Stand je Fenster für die Agenten-API. Zurück geht eine Nachricht,
 * `steer`: Ein Aufrufer mit der Stufe Steuern will dem Nutzer dieses Fensters etwas zeigen (agenten-zugriff/10).
 */
import * as v from 'valibot'
import { steerActionSchema, steerAnswerSchema, steerCallerSchema } from '../agent-api/steering'
import { viewReportSchema } from '../agent-api/view'
import { event, message } from './define'
import { requestId } from './values'

export const view = {
  /** Die Ansicht des Fensters hat sich geändert; entprellt, höchstens alle 250 ms. */
  changed: message('view.changed', { in: viewReportSchema }),
  /**
   * Eine Aktion des Steuerns für dieses Fenster; es antwortet mit `steered`. `focused`: Das Fenster hat den Fokus des
   * Systems; die Seite weiß es nicht, wenn ein Gast (Studio) die Tastatur hat. Nach `until` (`Date.now()`) wartet niemand
   * mehr auf die Antwort: Das Fenster lässt die Aktion fallen.
   */
  steer: event(
    'view.steer',
    v.strictObject({
      requestId,
      action: steerActionSchema,
      caller: steerCallerSchema,
      focused: v.boolean(),
      until: v.number()
    }),
    { role: 'command' }
  ),
  /** Was aus der Aktion `requestId` wurde. */
  steered: message('view.steered', { in: v.strictObject({ requestId, answer: steerAnswerSchema }) })
}
