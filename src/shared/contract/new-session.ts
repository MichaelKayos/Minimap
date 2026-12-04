/** Vertrag für den Bereich Neue Session. */
import * as v from 'valibot'
import {
  efforts,
  models,
  permissionModes,
  type ClaudeDefaults,
  type FolderList,
  type NewSessionChoices,
  type NewSessionForm,
  type NewSessionRequest
} from '../new-session'
import type { StartSessionResult } from '../session'
import type { StartTerminalData, TerminalSize } from '../terminal'
import { event, message, none, request, type } from './define'
import { requestId } from './values'

const count = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000))
const size: v.GenericSchema<TerminalSize> = v.object({ cols: count, rows: count })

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
   * `sessions.progress` mit dieser `requestId`. Mit `terminal` läuft der Start
   * in einem Terminal dieser Größe, das das Fenster zeigt: Dort fragt Claude
   * Code selbst nach Bestätigungen. Seine Ausgabe kommt als `terminalData`.
   */
  start: request('new-session.start', {
    in: v.object({ request: v.optional(newSessionRequest), requestId, terminal: v.optional(size) }),
    out: type<StartSessionResult>()
  }),
  /** Womit der Dialog beginnt. */
  form: request('new-session.form', { in: none, out: type<NewSessionForm>() }),
  /** Die gemerkte Wahl für den Schnellstart, blass auf der Karte (U10). */
  choices: request('new-session.choices', { in: none, out: type<NewSessionChoices>() }),
  /** „Zurücksetzen“ im Dialog: vergisst die gemerkte Wahl. */
  resetChoices: request('new-session.reset-choices', { in: none, out: type<void>() }),
  /** Die gemerkte Wahl hat sich geändert, durch einen Start aus dem Dialog oder „Zurücksetzen“. */
  choicesChanged: event('new-session.choices-changed', type<NewSessionChoices>()),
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
  /** Die Ausgabe des Terminals eines Starts. */
  terminalData: event('new-session.terminal-data', type<StartTerminalData>()),
  /** Eingabe in das Terminal eines Starts. */
  writeTerminal: message('new-session.write-terminal', { in: v.object({ requestId, data: v.string() }) }),
  resizeTerminal: message('new-session.resize-terminal', { in: v.object({ requestId, size }) }),
  /** Das Fenster zeigt das Terminal nicht mehr: Der Start darin endet. */
  closeTerminal: message('new-session.close-terminal', { in: v.object({ requestId }) }),
  /** Im Menü wurde „Neue Session“ gewählt. */
  requested: event('new-session.requested', type<void>()),
  /** Im Menü wurde der Dialog „Neue Session“ gewählt. */
  dialogRequested: event('new-session.dialog-requested', type<void>())
}
