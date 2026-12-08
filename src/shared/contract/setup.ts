/** Vertrag für die Einrichtung eines Ordners (setup-onboarding/01). */
import * as v from 'valibot'
import type { Language } from '../i18n'
import type { SetupPlan, SetupResult, SetupStatus } from '../setup/model'
import { event, message, none, request, type } from './define'
import { path } from './values'

/**
 * Was der Dialog wählt: den Ticket-Ordner (ohne ihn gilt `.scratch` oder der
 * aus `.minimap/workflow.json`) und die Sprache der Dateien (ohne sie die der
 * Oberfläche; setup-onboarding/05).
 */
// Nur der Typ aus `../i18n`: Der Wert zöge die Kataloge in den Preload.
const languages = ['de', 'en'] as const satisfies readonly Language[]
const choice = v.object({ root: v.optional(path), language: v.optional(v.picklist(languages)) })

export const setup = {
  /** Ist der Ordner eingerichtet, und ist der Hinweis für ihn ausgeblendet? */
  status: request('setup.status', { in: none, out: type<SetupStatus>() }),
  /** Was die Einrichtung täte, ohne zu schreiben. */
  plan: request('setup.plan', { in: choice, out: type<SetupPlan>() }),
  /** Richtet den Ordner ein. Schreibt nur Fehlendes; zuletzt `.minimap/setup.json`. */
  run: request('setup.run', { in: choice, out: type<SetupResult>() }),
  /** Blendet den Hinweis für diesen Ordner aus, auf diesem Rechner. */
  dismissHint: message('setup.dismiss-hint', { in: none }),
  /** Der Dialog wurde für diesen Ordner von selbst geöffnet; er öffnet sich dort nicht noch einmal (setup-onboarding/02). */
  markOffered: message('setup.mark-offered', { in: none }),
  /** Im Menü wurde „Projekt einrichten …“ gewählt. */
  requested: event('setup.requested', type<void>()),
  /** Der Stand hat sich geändert, etwa nach dem Einrichten in einem anderen Fenster. */
  statusChanged: event('setup.status-changed', type<SetupStatus>())
}
