/** Vertrag für den Bereich Sessions. */
import { starterIds } from '../agent-api/caller'
import { sessionMenuCommandIds } from '../commands'
import * as v from 'valibot'
import {
  sessionStatuses,
  type ArchiveSessionResult,
  type RenameSessionResult,
  type ResumeSessionResult,
  type Session,
  type SessionList,
  type SessionMenuChoice,
  type SessionMenuEntry,
  type SessionOverviews,
  type StopQuestion,
  type StopSessionResult
} from '../session'
import type { SessionProgress } from '../session-progress'
import { event, message, none, request, schemaOf } from './define'
import { sessionHandoverReply, sessionHandoverRequest } from './session-handover'
import { sessionHistorySchema } from './session-history'
import { backgroundSessionId, failure, name, requestId, revision, sessionId } from './values'

const menuAction = v.picklist(sessionMenuCommandIds)

const menuEntries = schemaOf<SessionMenuEntry[]>()(
  v.pipe(
    v.array(
      v.object({
        action: menuAction,
        label: name,
        enabled: v.boolean()
      })
    ),
    v.maxLength(10)
  )
)

const uuid = v.pipe(v.string(), v.uuid())
const status = v.picklist(sessionStatuses)

const session = schemaOf<Session>()(
  v.pipe(
    v.object({
      kind: v.optional(v.picklist(['terminal', 'native'])),
      providerId: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
      account: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
      accountNumber: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
      unclear: v.optional(v.literal(true)),
      hasNativeDraft: v.optional(v.boolean()),
      historyUnsaved: v.optional(v.boolean()),
      id: sessionId,
      cwd: v.string(),
      worktree: v.optional(v.string()),
      worktreeRemoved: v.optional(v.literal(true)),
      lastActivity: v.number(),
      archived: v.boolean(),
      status: v.optional(status),
      location: v.optional(v.picklist(['app', 'terminal', 'background', 'nowhere'])),
      origin: v.optional(v.picklist(['app', 'vscode', 'cli'])),
      starter: v.optional(v.picklist(starterIds)),
      automatic: v.optional(v.literal(true)),
      hostApp: v.optional(v.picklist(['desktop', 'vscode'])),
      waitingFor: v.optional(v.string()),
      limitUntil: v.optional(v.number()),
      replaces: v.optional(v.array(sessionId)),
      startedFrom: v.optional(sessionId),
      origins: v.optional(v.array(sessionId)),
      title: v.optional(v.string()),
      model: v.optional(v.string()),
      lastMessage: v.optional(v.string()),
      lastMessageAt: v.optional(v.number()),
      recentMessages: v.optional(v.array(v.string())),
      lastTurnInterrupted: v.optional(v.literal(true)),
      subagents: v.optional(
        v.array(
          v.object({
            id: v.string(),
            name: v.string(),
            status: v.picklist(['running', 'finished', 'unknown'])
          })
        )
      )
    }),
    v.check((item) => item.kind !== 'native' || v.is(uuid, item.id))
  )
)

export const sessionList = schemaOf<SessionList>()(
  v.object({
    revision,
    sessions: v.array(session),
    unavailable: v.optional(v.literal(true)),
    unreadAccounts: v.optional(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)))),
    deleted: v.optional(v.array(sessionId))
  })
)

const overviews = schemaOf<SessionOverviews>()(
  v.record(v.string(), v.object({ count: v.number(), status: v.optional(status) }))
)

const resumeResult = schemaOf<ResumeSessionResult>()(
  v.variant('outcome', [
    v.object({ outcome: v.literal('resumed') }),
    v.object({ outcome: v.literal('elsewhere') }),
    v.object({ outcome: v.literal('failed'), failure })
  ])
)

const renameResult = schemaOf<RenameSessionResult>()(
  v.variant('ok', [v.object({ ok: v.literal(true) }), v.object({ ok: v.literal(false), failure })])
)

const stopResult = schemaOf<StopSessionResult>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), stopped: v.boolean() }),
    v.object({ ok: v.literal(false), failure })
  ])
)

const stopQuestion = schemaOf<StopQuestion>()(
  v.object({ requestId: v.number(), message: v.string(), detail: v.string(), action: v.optional(v.string()) })
)

const progress = schemaOf<SessionProgress>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('start'),
      requestId: v.number(),
      phase: v.picklist(['worktree', 'copying', 'setup', 'preparing', 'launching', 'discovering'])
    }),
    v.object({ kind: v.literal('output'), requestId: v.number(), text: v.string() }),
    v.object({
      kind: v.literal('copy'),
      requestId: v.number(),
      note: v.union([v.literal('nothing'), v.object({ notCopied: v.string() })])
    }),
    v.object({
      kind: v.literal('stop'),
      requestId: v.number(),
      sessionId,
      phase: v.picklist(['checking', 'confirming', 'disconnecting', 'verifying', 'stopping'])
    })
  ])
)

export const sessions = {
  /** Die Sessions der Umgebung dieses Fensters, nach Startzeit, älteste zuerst. */
  list: request('sessions.list', { in: none, out: sessionList, reads: true }),
  /** Jede neue Liste. `revision` ist derselbe Zähler wie bei `list`. */
  changed: event('sessions.changed', sessionList, { role: 'state' }),
  /** Der Verlauf einer Session aus ihrem Transkript, für die Leseansicht. */
  history: request('sessions.history', { in: sessionId, out: sessionHistorySchema, reads: true }),
  /**
   * Die erste Nachricht eines neuen Chats aus dem Auftrag und Teilen dieser Session (remote-control/07). Liest nur; den
   * Chat öffnet und startet das Fenster danach wie jeden anderen.
   */
  handover: request('sessions.handover', { in: sessionHandoverRequest, out: sessionHandoverReply, reads: true }),
  /** Je eine Übersicht für die zuletzt geöffneten Umgebungen. */
  overviews: request('sessions.overviews', { in: none, out: overviews, reads: true }),
  /** Jeder neue Stand der Übersichten. */
  overviewsChanged: event('sessions.overviews-changed', overviews, { role: 'state' }),
  /**
   * Setzt eine Session fort, die nirgends läuft. Bei `resumed` hängt dieses
   * Fenster sie danach an. Läuft sie schon im Hintergrund, ist das Ergebnis
   * ebenfalls `resumed`.
   */
  resume: request('sessions.resume', { in: backgroundSessionId, out: resumeResult }),
  /**
   * Beendet eine Session mit Ort *App* oder *Hintergrund*. Beim Status *läuft*
   * fragt die App vorher nach. Scheitert es, meldet sie das selbst; der Grund
   * steht auch im Ergebnis. `stopped: true`: Die Session läuft nicht mehr.
   */
  stop: request('sessions.stop', {
    in: v.object({ sessionId, title: name, requestId }),
    out: stopResult
  }),
  /** Die Rückfrage vor dem Beenden, die dieses Fenster zeigen soll. */
  stopQuestion: event('sessions.stop-question', stopQuestion, { role: 'command' }),
  /** Die Antwort darauf. `confirmed`: Beenden. */
  answerStop: message('sessions.answer-stop', { in: v.object({ requestId, confirmed: v.boolean() }) }),
  /** Wie weit ein Start oder ein Beenden dieses Fensters ist. */
  progress: event('sessions.progress', progress, { role: 'stream' }),
  /**
   * Gibt der Session einen neuen Namen: in ihrem Terminal in der App mit
   * `/rename`, oder, wenn sie nirgends läuft, über das Agent SDK.
   */
  rename: request('sessions.rename', {
    in: v.object({ sessionId, name }),
    out: renameResult
  }),
  /** Archiviert eine Session der Umgebung über das Agent SDK (Session-Baum, sessions/42). */
  archive: request('sessions.archive', { in: sessionId, out: schemaOf<ArchiveSessionResult>()(renameResult) }),
  /** Zeigt das Rechtsklick-Menü einer Kachel. */
  showMenu: message('sessions.show-menu', { in: v.object({ sessionId, entries: menuEntries }), reads: true }),
  /** Was im Rechtsklick-Menü gewählt wurde. */
  menuChosen: event(
    'sessions.menu-chosen',
    schemaOf<SessionMenuChoice>()(v.object({ sessionId, action: menuAction })),
    { role: 'command' }
  )
}
