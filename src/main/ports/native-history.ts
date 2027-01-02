import { savedDiff } from '../../shared/sessions/native-diff'
import * as v from 'valibot'
import { transferState } from '../../shared/sessions/native-handoff'
import { savedDraft } from '../../shared/sessions/native-draft'
import { mailJob } from '../../shared/sessions/native-mail'
import { name } from '../../shared/contract/values'
import { nativeBranch } from '../../shared/sessions/native-branch'
import { nativeIdea } from '../../shared/sessions/native-idea'
import { parentLink, teamMemberSchema } from '../../shared/sessions/native-team'
import { compactionLog } from '../../shared/sessions/native-compaction'
import { storedConversation } from '../../shared/contract/native'
import { cwd, identifier, nativeReason, options } from '../../shared/sessions/native-values'
import type { ChatNotice } from '../../shared/sessions/chat-notices'
import type { SessionId } from '../../shared/brands'
import type { NativeReply } from './native-agent-provider'
import type { GoneThread } from './session-remains'

export const nativeHistoryEntry = v.strictObject({
  omittedDiffs: v.optional(
    v.fallback(v.optional(v.array(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))), undefined)
  ),
  verifiedDiffs: v.optional(v.fallback(v.optional(v.array(savedDiff)), undefined)),
  retainedThrough: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  /** Letzte Wahl des Besitzers. Auch ein fremder Leselauf lässt sie stehen (E329). Gespeichert in einer eigenen Datei. */
  ownerOptions: v.optional(options),
  mailTools: v.optional(v.literal(true)),
  /** Archiviert (native-agent-sessions/81); ohne Angabe oder bei ungültiger Angabe nicht. */
  archived: v.optional(v.fallback(v.optional(v.literal(true)), undefined)),
  mail: v.optional(v.fallback(v.optional(v.array(mailJob)), undefined)),
  kind: v.literal('native'),
  transfers: v.optional(transferState),
  environment: cwd,
  draft: v.optional(v.fallback(v.optional(savedDraft), undefined)),
  title: v.optional(name),
  parentLink: v.optional(parentLink),
  /** Nur zum Lesen der Zwischenfassung von #30. Neue Belege liegen neben dem Journal. */
  failedTeam: v.optional(v.array(teamMemberSchema)),
  /** Eine Idee vom Handy (remote-control/20); ungültig ist der Chat ein gewöhnlicher. */
  idea: v.optional(v.fallback(v.optional(nativeIdea), undefined)),
  /** Woraus er entstand (remote-control/67). Ein Chat mit dieser Angabe geht nach seinem Ende mit der nächsten Nachricht weiter. */
  branch: v.optional(v.fallback(v.optional(nativeBranch), undefined)),
  /** „Alles erlauben“ (remote-control/57): gilt über Ende und Neustart, bis der Nutzer es zurücknimmt. */
  allowsAll: v.optional(v.fallback(v.optional(v.literal(true)), undefined)),
  /** Das Gerät, das „Alles erlauben“ einschaltete; am Rechner keines. Gespeichert in einer eigenen Datei. */
  allowedBy: v.optional(identifier),
  /** Der Lauf, in dem Minimap eine Rückfrage ablehnte, weil niemand mehr antworten konnte (remote-control/151). */
  unanswered: v.optional(v.fallback(v.optional(identifier), undefined)),
  /** Der frühere Hauptchat seines Projekts (remote-control/29); heute ein Chat wie jeder in einem Baum. */
  main: v.optional(v.fallback(v.optional(v.literal(true)), undefined)),
  refusals: v.optional(v.array(v.strictObject({ commandId: identifier, reason: nativeReason }))),
  lastActivity: v.optional(v.number()),
  folder: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  cwd,
  conversation: storedConversation,
  /** Verdichtungen dieser Session mit Herkunft und Werten davor und danach (M15, Ticket 71). */
  // Ein unlesbares Protokoll fällt weg, statt das ganze Register unlesbar zu machen.
  compactions: v.optional(v.fallback(v.optional(compactionLog), undefined))
})
export type NativeEntry = v.InferOutput<typeof nativeHistoryEntry> & {
  /** Ein beschädigter Startbeleg sperrt nur Teamstarts, nicht den Verlauf. */
  teamUnreadable?: true
  /** Nur im Hauptprozess. Die Vergleichsbelege liegen getrennt vom strengen Chatformat. */
  commandReceipts?: { commandId: string; submittedAt: number; digest: string }[]
  /** Auftrag und Absendezeit bei einem Widerspruch, bis zur nächsten erfolgreichen Sicherung.
   * Das betrifft auch Textrunden, für die der Chat keinen eigenen Beleg führt. */
  disputedReceipts?: Map<string, number>
}

/** Ein Hinweis mit dem Chat, den er meint, soweit bekannt; ohne Chat gilt er für alle. */
export interface StoredChatNotice extends ChatNotice {
  id?: string | undefined
  environment?: string | undefined
}

/**
 * Räumt alles übrige zu gelöschten Chats auf und nennt, was dabei scheiterte. Ohne Gespräch ist nicht bekannt, bei welchem
 * Anbieter der Chat lief. `part`: `last` erst, wenn der alte Bestand die Chats nicht mehr nennt.
 */
export type RestOfChats = (
  chats: ReadonlyMap<SessionId, GoneThread | undefined>,
  part: 'first' | 'last'
) => Promise<readonly string[]>

/** Der Speicher der Chats, je Chat einer (remote-control/375). `value` heißt: Es liegt sicher auf der Platte. */
export interface NativeHistory {
  /** Beim Laden stand der Entwurf in der Chatdatei selbst, auch bei einer abweichenden internen Fassung. */
  draftInChat?(id: SessionId): boolean
  drafts?: {
    read(root: NativeEntry['environment'], composer: string): NativeReply<NativeEntry['draft']>
    write(
      root: NativeEntry['environment'],
      composer: string,
      previous: string | null,
      draft: NonNullable<NativeEntry['draft']>
    ): NativeReply<true>
    clear(root: NativeEntry['environment'], composer: string, previous: string): NativeReply<true>
    save(entry: NativeEntry, previous: string | null): NativeReply<true>
  }
  load(): NativeReply<NativeEntry[]>
  /** Sichert genau diesen Chat; die anderen bleiben unberührt. */
  save(entry: NativeEntry): NativeReply<true>
  /**
   * Entfernt die Chats zusammen oder keinen. Danach kehren sie auch nach einem Abbruch nicht zurück. Sie bleiben vermerkt,
   * bis auch der Rest (`clearRest`) weg ist.
   */
  remove(ids: readonly SessionId[], threads?: Readonly<Record<string, GoneThread>>): NativeReply<true>
  /** Wer den Rest aufräumt; vor `load` zu nennen. Er beginnt nie im selben Zug wie Laden oder Löschen. */
  clearRest(rest: RestOfChats): void
  /**
   * Warum es einen Chat nicht gibt: `deleted` nur, wenn ihn jemand ausdrücklich löschte, `unreadable`, wenn seine Datei
   * sich nicht lesen lässt oder fehlt, obwohl der Stand ihn nennt. `undefined`: Mehr ist nicht bekannt.
   */
  fateOf(id: string): 'deleted' | 'unreadable' | undefined
  /** Was beim Laden auffiel; vor `load` nichts. */
  notices(): readonly StoredChatNotice[]
  /** Holt beim nächsten Start aus dem alten Bestand, was hier fehlt und nicht als gelöscht gemerkt ist. */
  adopt(): NativeReply<true>
}
