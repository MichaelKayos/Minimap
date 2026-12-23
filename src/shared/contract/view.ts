/**
 * Vertrag der Ansicht (agenten-zugriff/05): Jedes Fenster meldet, was es zeigt, und den Schalter
 * „Seite mitsenden“; der Hauptprozess hält den letzten Stand je Fenster für die Agenten-API.
 */
import { viewReportSchema } from '../agent-api/view'
import { message } from './define'

export const view = {
  /** Die Ansicht des Fensters hat sich geändert; entprellt, höchstens alle 250 ms. */
  changed: message('view.changed', { in: viewReportSchema })
}
