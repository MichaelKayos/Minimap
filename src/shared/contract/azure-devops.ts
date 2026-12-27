/**
 * Azure DevOps in einem Ordner: die Verbindung (azure-devops/02) mit Stand, Verbinden, Abbrechen und Trennen, und das
 * Backlog (azure-devops/03, 04, 05) mit Stand, Liste, Abruf, Rückfrage und Abbrechen.
 */
import * as v from 'valibot'
import {
  backlogItemSchema,
  backlogStateSchema,
  fetchReasons,
  fetchReportSchema,
  overwriteAnswers
} from '../azure-devops/backlog'
import { connectionReasons } from '../azure-devops/reasons'
import { connectionStateSchema } from '../azure-devops/state'
import { teamIdSchema, teamsStateSchema } from '../azure-devops/teams'
import { event, message, none, nothing, request } from './define'

/** Roh: Ob die Namen gelten, entscheidet der Dienst und antwortet mit `invalid`. */
const target = v.object({
  organization: v.pipe(v.string(), v.maxLength(2000)),
  project: v.pipe(v.string(), v.maxLength(2000))
})
const outcome = v.union([
  v.object({ value: connectionStateSchema }),
  v.object({ reason: v.picklist(connectionReasons) })
])

export const azureDevOps = {
  state: request('azure-devops.state', { in: none, out: connectionStateSchema, reads: true }),
  /** Die Bestätigung des Nutzers auf diesem Rechner: prüft das Projekt und schreibt erst dann. */
  connect: request('azure-devops.connect', { in: target, out: outcome }),
  /** Bricht die laufende Prüfung des Ordners ab. */
  cancel: request('azure-devops.cancel', { in: none, out: nothing }),
  disconnect: request('azure-devops.disconnect', { in: target, out: outcome }),
  /** Was im Ordner liegt und wann es geholt wurde; ohne Netz, ohne `az` und ohne Bestätigung. */
  backlog: request('azure-devops.backlog', { in: none, out: backlogStateSchema, reads: true }),
  /** Die Liste dazu, nach Nummer; getrennt vom Stand, weil der bei jedem Schritt eines Abrufs an alle Fenster geht. */
  items: request('azure-devops.items', { in: none, out: v.array(backlogItemSchema), reads: true }),
  /** Die Teams aus dem letzten Abruf auf diesem Rechner und das gewählte; ohne Netz und ohne `az`. */
  teams: request('azure-devops.teams', { in: none, out: teamsStateSchema, reads: true }),
  /** Merkt sich die Wahl für den Ordner auf diesem Rechner; ohne `team` alle Teams. */
  chooseTeam: request('azure-devops.choose-team', { in: v.object({ team: v.optional(teamIdSchema) }), out: nothing }),
  /** Solange die Seite steht, kommt nach jeder Änderung der Dateien `backlogChanged`. */
  watch: message('azure-devops.watch', { in: none, reads: true }),
  unwatch: message('azure-devops.unwatch', { in: none, reads: true }),
  /**
   * Holt alle offenen Work Items, schreibt sie als Dateien und entfernt erledigte; antwortet, wenn der Abruf zu Ende ist.
   * Vor von Hand geänderten Dateien wartet er: Die Frage steht dann im Stand dieses Fensters (`question`).
   */
  fetch: request('azure-devops.fetch', {
    in: none,
    out: v.union([v.object({ value: fetchReportSchema }), v.object({ reason: v.picklist(fetchReasons) })])
  }),
  /** Die Antwort auf `question`, nur mit deren Kennung und nur aus dem Fenster, das abruft. */
  answerOverwrite: request('azure-devops.answer-overwrite', {
    in: v.object({ question: v.pipe(v.string(), v.maxLength(100)), answer: v.picklist(overwriteAnswers) }),
    out: nothing
  }),
  /** Bricht den Abruf des Ordners ab, gleich welches Fenster ihn begann. */
  cancelFetch: request('azure-devops.cancel-fetch', { in: none, out: nothing }),
  /**
   * Der Stand nach jedem Schritt eines Abrufs, an jedes Fenster des Ordners, und nach einer Änderung der Dateien, an
   * jedes mit `watch`. Ohne `running` können Liste und Verbindung andere sein.
   */
  backlogChanged: event('azure-devops.backlog-changed', backlogStateSchema, { role: 'state' })
}
