import { remoteInfo, remoteLaunching, remotePending, remoteSettings, remoteUnsaved } from '../remote'
import { verificationRequest, verificationOutcome } from '../sessions/native-verification'
import * as v from 'valibot'
import {
  nativeAnswer,
  nativeCapabilities,
  nativeConnection,
  nativeInterrupt,
  nativeSteer,
  nativeMessage
} from '../sessions/native-provider'
import { handoffDraft, handoffFolder, handoffInfo, handoffRequest, destination } from '../sessions/native-handoff'
import { planAction } from '../sessions/native-plan'
import { nativeDraftWrite, savedDraft } from '../sessions/native-draft'
import { runtimeReport } from '../sessions/native-runtime'
import { nativeReview } from '../sessions/native-review'
import { previewRequest, previewState } from '../sessions/native-preview'
import { inventory } from '../sessions/native-inventory'
import { nativeFolderFacts } from '../sessions/native-folder-facts'
import { automationCommand, automationList, automationNotice } from '../sessions/native-automation'
import { historyQuery, historyPage } from '../sessions/provider-history'
import { changeQuery, changeRequest, nativeChangesResult } from '../sessions/native-changes'
import { teamState, teamLaunch, teamEvidence } from '../sessions/native-team'
import { mailCommand, mailState } from '../sessions/native-mail'
import { gitQuery, gitRequest, gitStatus, gitOutcome } from '../sessions/native-git'
import { nativeEvent, nativeSnapshot, storedNativeEvent } from '../sessions/native-session'
import { nativeGrant } from '../sessions/native-grants'
import {
  identifier,
  nativeReason,
  options,
  providerId,
  runId,
  sequence,
  nativeSessionId as sessionId
} from '../sessions/native-values'
import { sessionList } from './sessions'
import { name } from './values'
import { attachments, skillId } from '../sessions/native-context'
import { filledEntry } from './values'
import { event, message, none, request } from './define'
import { attachedSchema } from '../work-contexts/session-links'
import { idSchema } from '../work-contexts/model'
import { compactionLog } from '../sessions/native-compaction'

function reply<S extends v.GenericSchema>(value: S) {
  return v.union([v.strictObject({ value }), v.strictObject({ reason: nativeReason })])
}

// Im gespeicherten Verlauf fehlen flüchtige Messwerte und Zwischenstände der Ausgabe.
const eventList = (compact: boolean, item: typeof nativeEvent | typeof storedNativeEvent = nativeEvent) =>
  v.pipe(
    v.array(item),
    v.check((items) =>
      items.every((item, index) => {
        const previous = items[index - 1]
        return (
          previous === undefined ||
          (item.sessionId === previous.sessionId &&
            (compact ? item.sequence > previous.sequence : item.sequence === previous.sequence + 1))
        )
      })
    )
  )
const events = eventList(false)
const historyOf = (item?: typeof storedNativeEvent) =>
  v.array(
    v.strictObject({
      commandId: identifier,
      submittedAt: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
      observed: v.optional(v.record(v.string(), v.pipe(v.number(), v.safeInteger(), v.minValue(0)))),
      promptPrefix: v.optional(nativeMessage.prompt),
      prompt: nativeMessage.prompt,
      references: v.optional(nativeMessage.references),
      events: eventList(true, item)
    })
  )
export const conversation = v.strictObject({ snapshot: nativeSnapshot, history: historyOf() })
/** Der gespeicherte Verlauf im Journal: liest auch Altformen der Ereignisse (`storedNativeEvent`). */
export const storedConversation = v.strictObject({ snapshot: nativeSnapshot, history: historyOf(storedNativeEvent) })
const current = reply(conversation)
const accepted = reply(v.literal(true))
/** Archivieren und Wiederherstellen (native-agent-sessions/81): eine geschlossene, eigene Liste der Gründe. */
const shelved = v.union([
  v.strictObject({ value: v.literal(true) }),
  v.strictObject({ reason: v.picklist(['busy', 'gone', 'storage']) })
])
export type NativeArchiveReply = v.InferOutput<typeof shelved>
const access = { in: providerId, out: nativeConnection }
const skillCatalog = v.union([
  v.strictObject({
    value: v.array(skillId),
    versions: v.optional(v.array(v.strictObject({ id: skillId, version: identifier }))),
    unreadable: v.optional(v.array(skillId))
  }),
  v.strictObject({ reason: nativeReason })
])
const overview = v.object({ ...sessionList.entries, reason: v.optional(nativeReason) })
// Der Arbeitsordner, das Konto und die Thread-Bindung kommen aus dem Hauptprozess.
const draft = v.strictObject({
  sessionId,
  commandId: identifier,
  expectedSequence: v.optional(sequence),
  options,
  planAction: v.optional(planAction),
  planAt: v.optional(sequence),
  attachments,
  ...nativeMessage,
  after: v.optional(v.strictObject({ runId, sequence })),
  /**
   * Der angehängte Grundkontext, den „Mit Kontext senden“ bestätigt (M15, Ticket 58): nur Stand und
   * bestätigte Fassung; den Inhalt baut und prüft der Hauptprozess erst beim Versand.
   */
  workContext: v.optional(v.strictObject({ id: idSchema, ...attachedSchema.entries }))
})

export type NativeDraft = v.InferOutput<typeof draft>

export const native = {
  remote: request('native.remote', {
    in: remoteSettings,
    out: v.union([
      remoteInfo,
      remoteUnsaved,
      /** `right-not-granted`: Ein Recht ließ sich nicht speichern und gilt nicht; die Freigabe läuft weiter. */
      v.strictObject({
        ...remotePending,
        ...remoteLaunching,
        reason: v.picklist(['certificate', 'network', 'unbuilt', 'unavailable', 'off', 'right-not-granted'])
      })
    ])
  }),

  mail: request('native.mail', { in: sessionId, out: reply(mailState), reads: true }),
  mailCommand: request('native.mail-command', { in: mailCommand, out: reply(mailState) }),
  /**
   * Der neue Stand der Post einer Session, an das Fenster, das sie bedient (architecture/135: der Stand, nicht nur
   * „lies neu“). Ein anderes Fenster liest ihn mit `mail`.
   */
  mailChanged: event('native.mail-changed', v.object({ sessionId, mail: reply(mailState) }), { role: 'state' }),
  verifyPreview: request('native.verify-preview', { in: verificationRequest, out: reply(verificationOutcome) }),
  preview: request('native.preview', { in: previewRequest, out: reply(previewState) }),
  discover: request('native.discover', {
    in: v.strictObject({ sessionId, query: historyQuery }),
    out: reply(historyPage),
    reads: true
  }),
  connection: request('native.connection', { ...access, reads: true }),
  signIn: request('native.sign-in', access),
  cancelSignIn: request('native.cancel-sign-in', access),
  signOut: request('native.sign-out', access),
  runtime: request('native.runtime', { in: providerId, out: reply(runtimeReport), reads: true }),
  capabilities: request('native.capabilities', { in: providerId, out: reply(nativeCapabilities), reads: true }),
  overview: request('native.overview', { in: none, out: overview, reads: true }),
  overviewChanged: event('native.overview-changed', overview, { role: 'state' }),
  rename: request('native.rename', { in: v.strictObject({ sessionId, name }), out: accepted }),
  files: request('native.files', { in: sessionId, out: reply(v.array(filledEntry)), reads: true }),
  inventory: request('native.inventory', { in: sessionId, out: reply(inventory), reads: true }),
  /** Repository und Gedächtnis des Arbeitsordners für den Reiter „Umgebung“ (native-agent-sessions/57). Liest nur. */
  folderFacts: request('native.folder-facts', { in: sessionId, out: reply(nativeFolderFacts), reads: true }),
  /** Öffnet das Gedächtnis des Anbieters (Claude Code: `MEMORY.md`) im Standardprogramm; Minimap schreibt dort nie. */
  openMemory: request('native.open-memory', { in: sessionId, out: accepted, reads: true }),
  automations: request('native.automations', { in: sessionId, out: reply(automationList), reads: true }),
  automation: request('native.automation', { in: automationCommand, out: reply(automationList) }),
  automationNotice: event('native.automation-notice', automationNotice, { role: 'command' }),
  skills: request('native.skills', { in: sessionId, out: skillCatalog, reads: true }),
  /** Vor dem Start einer Session (rechte Seitenleiste): Dateien und Skills des Projekts im Ordner der Umgebung. */
  folderFiles: request('native.folder-files', { in: providerId, out: reply(v.array(filledEntry)), reads: true }),
  folderSkills: request('native.folder-skills', { in: providerId, out: skillCatalog, reads: true }),
  list: request('native.list', { in: none, out: reply(v.array(nativeSnapshot)), reads: true }),
  folders: request('native.folders', {
    in: none,
    out: reply(v.array(v.strictObject({ key: identifier, path: v.string(), busy: v.boolean() }))),
    reads: true
  }),
  open: request('native.open', {
    in: v.union([providerId, v.strictObject({ providerId, folder: identifier })]),
    out: current
  }),
  saveTransfer: request('native.save-transfer', { in: handoffDraft, out: accepted }),
  transfer: request('native.transfer', { in: handoffRequest, out: reply(destination) }),
  transferInfo: request('native.transfer-info', { in: sessionId, out: reply(handoffInfo), reads: true }),
  terminalSource: request('native.terminal-source', { in: identifier, out: reply(destination), reads: true }),
  fork: request('native.fork', {
    in: v.strictObject({
      sessionId,
      commandId: identifier,
      sequence,
      text: nativeMessage.prompt,
      name,
      folder: v.optional(handoffFolder)
    }),
    out: current
  }),
  resume: request('native.resume', { in: sessionId, out: current }),
  /** Setzt mit der Anmeldung fort, die das Konto jetzt hat; nur auf Klick (mehrere-konten/20, D22). */
  acceptLogin: request('native.accept-login', { in: sessionId, out: current }),
  start: request('native.start', { in: draft, out: current }),
  steer: request('native.steer', { in: nativeSteer, out: accepted }),
  saveDraft: request('native.save-draft', { in: nativeDraftWrite, out: accepted }),
  saveHistory: request('native.save-history', { in: sessionId, out: accepted }),
  interrupt: request('native.interrupt', { in: nativeInterrupt, out: accepted }),
  // Native Verdichtung (M15, Ticket 71): nur ausdrücklich, mit Protokoll als Antwort.
  compact: request('native.compact', { in: sessionId, out: reply(compactionLog) }),
  /** Nach einem unklaren Ausgang: bewusst erneut anfordern oder als erledigt markieren (S-53). */
  compactAgain: request('native.compact-again', { in: sessionId, out: reply(compactionLog) }),
  compactionDone: request('native.compaction-done', { in: sessionId, out: reply(compactionLog) }),
  compactions: request('native.compactions', { in: sessionId, out: reply(compactionLog), reads: true }),
  answer: request('native.answer', { in: nativeAnswer, out: accepted }),
  /** „Alles erlauben“ (`on`) oder „Wieder fragen“; gilt für diesen Chat, bis der Nutzer es zurücknimmt. */
  allowAll: request('native.allow-all', { in: v.strictObject({ sessionId, on: v.boolean() }), out: accepted }),
  close: request('native.close', { in: sessionId, out: accepted }),
  deleteHistory: request('native.delete-history', { in: sessionId, out: accepted }),
  /** Nur eine beendete Session; `busy` sonst, `gone`, wenn es sie in dieser Umgebung nicht gibt. */
  archive: request('native.archive', { in: sessionId, out: shelved }),
  unarchive: request('native.unarchive', { in: sessionId, out: shelved }),
  changes: request('native.changes', { in: changeQuery, out: reply(nativeChangesResult), reads: true }),
  team: request('native.team', { in: sessionId, out: reply(teamState), reads: true }),
  teamEvidence: request('native.team-evidence', { in: changeQuery, out: reply(teamEvidence), reads: true }),
  teamLaunch: request('native.team-launch', { in: teamLaunch, out: reply(sessionId) }),
  changeFile: request('native.change-file', { in: changeRequest, out: accepted }),
  gitStatus: request('native.git-status', { in: gitQuery, out: reply(gitStatus), reads: true }),
  gitAction: request('native.git-action', { in: gitRequest, out: reply(gitOutcome) }),
  review: request('native.review', {
    in: v.strictObject({ sessionId, sequence }),
    out: reply(nativeReview),
    reads: true
  }),
  snapshot: request('native.snapshot', {
    in: sessionId,
    out: reply(
      v.strictObject({
        ...conversation.entries,
        draft: v.optional(savedDraft),
        observing: v.exactOptional(v.literal(true)),
        // Nur aus dem Speicher des Hauptprozesses, nie aus der gespeicherten Session (G15).
        grants: v.exactOptional(v.array(nativeGrant))
      })
    ),
    reads: true
  }),
  replay: request('native.replay', {
    in: v.strictObject({ sessionId, after: sequence }),
    out: reply(v.union([conversation, v.strictObject({ events })])),
    reads: true
  }),
  unsubscribe: message('native.unsubscribe', { in: sessionId, reads: true }),
  resynced: event('native.resynced', nativeSnapshot, { key: 'sessionId', role: 'state' }),
  updated: event('native.updated', nativeEvent, { key: 'sessionId', role: 'stream' })
}
