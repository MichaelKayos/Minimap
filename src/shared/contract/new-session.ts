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
  type NewSessionRequest,
  type WorktreeForm,
  type WorktreeRequest
} from '../new-session'
import { WORKTREE_UNAVAILABLE } from '../git/new-worktree'
import type { StartSessionResult } from '../session'
import type { StartTerminalData, StartTerminalExit } from '../terminal'
import { event, message, none, nothing, request, schemaOf } from './define'
import { ptyExit } from './terminal'
import { failure, filledPath, name, path, prompt, requestId, sessionId, size, terminalText } from './values'

const model = v.optional(v.picklist(models))

/** Ordnername eines Features als Besitzer (worktree-management/05); ob er taugt, prüft `worktreePurpose`. */
const featureName = v.pipe(v.string(), v.nonEmpty(), v.maxLength(255))

/** Name eines Branches oder Commits; ob `git` ihn nehmen darf, prüft der Adapter (`isSafeRefName`). */
const refName = v.pipe(v.string(), v.nonEmpty(), v.maxLength(255))

const worktreeRequest = schemaOf<WorktreeRequest>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('new'),
      base: refName,
      ticket: v.optional(path),
      feature: v.optional(featureName),
      short: v.pipe(v.string(), v.regex(/^[0-9a-z]{1,12}$/)),
      prepares: v.optional(v.boolean())
    }),
    v.object({ kind: v.literal('existing'), path: filledPath, setup: v.optional(v.array(v.string())) })
  ])
)

const newSessionRequest = schemaOf<NewSessionRequest>()(
  v.object({
    folder: path,
    model,
    effort: v.optional(v.picklist(efforts)),
    permissionMode: v.optional(v.picklist(permissionModes)),
    name,
    prompt,
    worktree: v.optional(worktreeRequest)
  })
)

const worktreeForm = schemaOf<WorktreeForm>()(
  v.object({
    unavailable: v.optional(v.picklist(WORKTREE_UNAVAILABLE)),
    base: v.optional(v.string()),
    bases: v.array(v.string()),
    dirty: v.boolean(),
    short: v.string(),
    names: v.optional(v.object({ name: v.string(), branch: v.string(), path: v.string() })),
    prepares: v.optional(v.boolean())
  })
)

const choices = schemaOf<NewSessionChoices>()(
  v.object({
    folder: v.string(),
    model,
    effort: v.optional(v.picklist(efforts)),
    permissionMode: v.optional(v.picklist(permissionModes))
  })
)

const startResult = schemaOf<StartSessionResult>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), sessionId }),
    v.object({
      ok: v.literal(false),
      failure,
      worktree: v.optional(v.string()),
      setup: v.optional(v.array(v.string())),
      setupOrigins: v.optional(v.array(v.object({ file: v.string(), command: v.optional(v.string()) }))),
      incomplete: v.optional(v.string()),
      gitMessage: v.optional(v.string())
    })
  ])
)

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
    out: startResult
  }),
  /** Womit der Dialog beginnt. */
  form: request('new-session.form', { in: none, out: schemaOf<NewSessionForm>()(v.object({ choices })), reads: true }),
  /** Die gemerkte Wahl für den Schnellstart, blass auf der Karte (U10). */
  choices: request('new-session.choices', { in: none, out: choices, reads: true }),
  /** „Zurücksetzen“ im Dialog: vergisst die gemerkte Wahl. */
  resetChoices: request('new-session.reset-choices', { in: none, out: nothing }),
  /** Die gemerkte Wahl hat sich geändert, durch einen Start aus dem Dialog oder „Zurücksetzen“. */
  choicesChanged: event('new-session.choices-changed', choices),
  /**
   * Was der Dialog zur Wahl eines Worktrees braucht (worktree-management/04):
   * ob Git taugt, die Basis, ob der Hauptordner Ungespeichertes hat, und Name,
   * Branch und Ort eines neuen Worktrees für dieses Ticket (Pfad relativ zur
   * Umgebung), sonst dieses Feature (Ordnername, worktree-management/05).
   */
  worktreeForm: request('new-session.worktree-form', {
    in: v.object({ ticket: v.optional(path), feature: v.optional(featureName) }),
    out: worktreeForm,
    reads: true
  }),
  /** Die wählbaren Startordner der Umgebung. */
  folders: request('new-session.folders', {
    in: none,
    out: schemaOf<FolderList>()(v.object({ folders: v.array(v.string()), truncated: v.boolean() })),
    reads: true
  }),
  /**
   * Was bei diesem Startordner ohne Schalter nach den Claude-Einstellungen
   * gälte. `model` ist die Wahl im Dialog: Der Effort kann davon abhängen.
   */
  claudeDefaults: request('new-session.claude-defaults', {
    in: v.object({ folder: path, model }),
    out: schemaOf<ClaudeDefaults>()(
      v.object({
        model: v.optional(v.string()),
        effort: v.optional(v.string()),
        permissionMode: v.optional(v.string())
      })
    ),
    reads: true
  }),
  /** Die Ausgabe des Terminals eines Starts. */
  terminalData: event(
    'new-session.terminal-data',
    schemaOf<StartTerminalData>()(v.object({ requestId: v.number(), data: v.string() }))
  ),
  /** Das Ende des Prozesses im Terminal eines Starts; den Hinweis dazu schreibt das Fenster. */
  terminalExit: event(
    'new-session.terminal-exit',
    schemaOf<StartTerminalExit>()(v.object({ requestId: v.number(), exit: ptyExit }))
  ),
  /** Eingabe in das Terminal eines Starts. */
  writeTerminal: message('new-session.write-terminal', {
    in: v.object({ requestId, data: terminalText }),
    reads: true
  }),
  resizeTerminal: message('new-session.resize-terminal', { in: v.object({ requestId, size }), reads: true }),
  /**
   * „Abbrechen“ am laufenden Schritt „Worktree anlegen“, „Dateien kopieren“
   * oder „Vorbereiten“ (worktree-management/19): bricht den Start mit dieser
   * `requestId` ab; sein Ergebnis kommt wie sonst als Antwort auf `start`.
   */
  cancel: request('new-session.cancel', { in: v.object({ requestId }), out: nothing }),
  /** Das Fenster zeigt das Terminal nicht mehr: Der Start darin endet. */
  closeTerminal: message('new-session.close-terminal', { in: v.object({ requestId }), reads: true })
}
