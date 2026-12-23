/**
 * Vertrag der technischen Ereignisse eines Arbeitsstands (M15, Ticket 62): die erfassten Fakten,
 * „Arbeitsstand aktualisieren“, die Rückkehr mit Übernahme oder Verwerfen des Vorgemerkten und die
 * Antwort auf einen Abschlussvorschlag. Zuordnung und Wirkung bestimmt der Hauptprozess; ein Fenster
 * handelt als Nutzer. Keine dieser Anfragen startet einen Modellauftrag.
 */
import * as v from 'valibot'
import { CLOSING_DECISIONS, contextFactsSchema, HELD_DECISIONS, type ContextFacts } from '../work-contexts/events'
import { idSchema, workContextSchema, type WorkContext } from '../work-contexts/model'
import { event, request } from './define'
import { access, confirmedAt } from './work-contexts'

const one = access<WorkContext>(workContextSchema)

export const workContextEvents = {
  /** Die Fakten des Stands mit Zuordnung, Herkunft und Wirkung, dazu die Antworten auf Abschlussvorschläge. */
  facts: request('work-context-events.facts', {
    in: v.object({ id: idSchema }),
    out: access<ContextFacts>(contextFactsSchema),
    reads: true
  }),
  /** Prüft den Stand jetzt mit derselben Regel wie die Automatik; ohne Modellaufruf. */
  refresh: request('work-context-events.refresh', {
    in: v.object({ id: idSchema }),
    out: access<{ added: number }>(v.object({ added: v.pipe(v.number(), v.safeInteger(), v.minValue(0)) }))
  }),
  /** Setzt fort und übernimmt oder verwirft das Vorgemerkte in einem Schritt. */
  settleHeld: request('work-context-events.settle-held', {
    in: v.object({ id: idSchema, decision: v.picklist(HELD_DECISIONS) }),
    out: one
  }),
  /** Antwortet auf einen Abschlussvorschlag; nur `complete` ändert den Zustand. */
  answerClosing: request('work-context-events.answer-closing', {
    in: v.object({
      id: idSchema,
      cause: v.pipe(v.string(), v.nonEmpty(), v.maxLength(2048)),
      decision: v.picklist(CLOSING_DECISIONS)
    }),
    out: one
  }),
  /** Erst nach der bestätigten Transaktion: Ein Stand hat neue Fakten oder eine Antwort. */
  changed: event('work-context-events.changed', v.object({ id: idSchema, ...confirmedAt }), { role: 'state' })
}
