/** Vertrag für den Bereich Neue Session. */
import * as v from 'valibot'
import {
  efforts,
  models,
  permissionModes,
  type ClaudeDefaults,
  type FolderList,
  type NewSessionForm,
  type NewSessionRequest
} from '../new-session'
import type { StartSessionResult } from '../session'
import { event, none, request, type } from './define'
import { requestId } from './values'

const model = v.optional(v.picklist(models))

const newSessionRequest: v.GenericSchema<NewSessionRequest> = v.object({
  folder: v.string(),
  model,
  effort: v.optional(v.picklist(efforts)),
  permissionMode: v.optional(v.picklist(permissionModes)),
  name: v.string(),
  prompt: v.string()
})

export const newSession = {
  /**
   * Startet eine neue Session in der Umgebung dieses Fensters. Mit `request`
   * gilt die Eingabe aus dem Dialog, und die App merkt sie sich. Ohne ist es
   * der Schnellstart mit den gemerkten Werten. Der Fortschritt kommt als
   * `sessions.progress` mit dieser `requestId`.
   */
  start: request('new-session.start', {
    in: v.object({ request: v.optional(newSessionRequest), requestId }),
    out: type<StartSessionResult>()
  }),
  /** Womit der Dialog beginnt. */
  form: request('new-session.form', { in: none, out: type<NewSessionForm>() }),
  /** Die wählbaren Startordner der Umgebung. */
  folders: request('new-session.folders', { in: none, out: type<FolderList>() }),
  /**
   * Was bei diesem Startordner ohne Schalter nach den Claude-Einstellungen
   * gälte. `model` ist die Wahl im Dialog: Der Effort kann davon abhängen.
   */
  claudeDefaults: request('new-session.claude-defaults', {
    in: v.object({ folder: v.string(), model }),
    out: type<ClaudeDefaults>()
  }),
  /** Im Menü wurde „Neue Session“ gewählt. */
  requested: event('new-session.requested', type<void>()),
  /** Im Menü wurde der Dialog „Neue Session“ gewählt. */
  dialogRequested: event('new-session.dialog-requested', type<void>())
}
