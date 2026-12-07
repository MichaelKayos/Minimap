/** Vertrag für die Einrichtung eines Ordners (app-rahmen/22). */
import * as v from 'valibot'
import type { SetupPlan, SetupResult, SetupStatus } from '../setup/model'
import { event, message, none, request, type } from './define'
import { path } from './values'

/** Der Ticket-Ordner aus dem Dialog; ohne ihn gilt `.scratch` oder der aus `.minimap/workflow.json`. */
const root = v.object({ root: v.optional(path) })

export const setup = {
  /** Ist der Ordner eingerichtet, und ist der Hinweis für ihn ausgeblendet? */
  status: request('setup.status', { in: none, out: type<SetupStatus>() }),
  /** Was die Einrichtung täte, ohne zu schreiben. */
  plan: request('setup.plan', { in: root, out: type<SetupPlan>() }),
  /** Richtet den Ordner ein. Schreibt nur Fehlendes; zuletzt `.minimap/setup.json`. */
  run: request('setup.run', { in: root, out: type<SetupResult>() }),
  /** Blendet den Hinweis für diesen Ordner aus, auf diesem Rechner. */
  dismissHint: message('setup.dismissHint', { in: none }),
  /** Der Dialog wurde für diesen Ordner von selbst geöffnet; er öffnet sich dort nicht noch einmal (app-rahmen/23). */
  markOffered: message('setup.markOffered', { in: none }),
  /** Im Menü wurde „Projekt einrichten …“ gewählt. */
  requested: event('setup.requested', type<void>()),
  /** Der Stand hat sich geändert, etwa nach dem Einrichten in einem anderen Fenster. */
  statusChanged: event('setup.statusChanged', type<SetupStatus>())
}
