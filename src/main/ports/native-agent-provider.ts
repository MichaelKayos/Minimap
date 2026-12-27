import type { RuntimeReport } from '../../shared/sessions/native-runtime'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { HistoryQuery, HistoryPage } from '../../shared/sessions/provider-history'
import type { Refused } from '../../shared/file-problem'
import type {
  NativeConnection,
  NativeCapabilities,
  NativeOpen,
  NativeResume,
  NativeStart,
  NativeInterrupt,
  NativeSteer,
  ProviderAnswer
} from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { Disposable } from './disposable'

export type NativeReply<T> = { value: T } | Refused<NativeReason>
export type SkillCatalog = NativeReply<string[]> & {
  versions?: { id: string; version: string }[]
  /** Skills des Projekts, deren Kopf sich nicht lesen lässt: sichtbar, aber nicht wählbar (workflows/69). */
  unreadable?: string[]
}
type Emit = (event: NativeEvent) => void
type Acknowledgement = Promise<NativeReply<true>>

export type MailToolAction =
  | { kind: 'list' }
  | { kind: 'status'; id: string }
  | {
      kind: 'send'
      text: string
      targets: ({ kind: 'session'; sessionId: SessionId } | { kind: 'new'; name: string; role?: string | undefined })[]
    }

export type MailToolHandler = (input: {
  sessionId: SessionId
  runId: NativeStart['runId']
  callId: string
  action: MailToolAction
}) => Promise<NativeReply<string>>

/** Pro Gespräch genau eine Quelle. Erst das bestätigte Ereignis beendet einen Lauf. */
export interface NativeAgentProvider {
  /** Einmaliger Lauf ohne Projektordner und ohne eigene Werkzeuge. Kein Rückgriff auf start(). */
  review?(input: {
    sessionId: SessionId
    model: string
    prompt: string
    allowed: () => boolean
    signal: AbortSignal
  }): Promise<NativeReply<string>>
  quota?(): import('../../shared/provider-quota').QuotaWindow[]
  /** Ob der Anbieter den letzten Turn wegen seines Limits ablehnte oder zuließ (mehrere-konten/10). */
  limit?(): import('../../shared/provider-quota').LimitReport | undefined
  bindMail?(handler: MailToolHandler): Disposable
  supportsMail?(sessionId: SessionId): boolean
  /** Ausschließlich über eine vorhandene Verbindung im isolierten Profil. */
  discover?(sessionId: SessionId, query: HistoryQuery, known: ReadonlySet<string>): Promise<NativeReply<HistoryPage>>
  readonly id: NativeSnapshot['providerId']
  inspectRuntime?(): Promise<RuntimeReport>
  connection(): Promise<NativeConnection>
  signIn(): Promise<NativeConnection>
  cancelSignIn(): Promise<NativeConnection>
  signOut(): Promise<NativeConnection>
  skills?(sessionId: SessionId): Promise<SkillCatalog>
  /** Die Skills des Projekts ohne Session, für den Entwurf vor dem Start. Nur statische Dateien, kein Prozess. */
  projectSkills?(cwd: AbsolutePath): Promise<SkillCatalog>
  capabilities(sessionId?: SessionId): Promise<NativeReply<NativeCapabilities>>
  open(input: NativeOpen, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  /** Nur zum Nachweis des noch lebenden Laufs. Sendet keinen neuen Auftrag. */
  recover?(state: Extract<NativeSnapshot, { phase: 'active' }>, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  resume(input: NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  /**
   * Vor der ersten Nachricht eines Gesprächs ohne Auftrag (cli-aufrufe/58): stellt die Laufzeit bereit und nennt den
   * Thread, an den die Nachricht geht. Sendet nichts. Kennt ein neuer Prozess den leeren Thread nicht, darf der
   * Anbieter ihn ersetzen. Fehlt bei Anbietern, deren leerer Thread jeden Prozess überdauert.
   */
  ready?(sessionId: SessionId): Promise<NativeReply<NativeSnapshot['threadId']>>
  start(input: NativeStart): Acknowledgement
  steer?(input: NativeSteer): Acknowledgement
  interrupt(input: NativeInterrupt): Acknowledgement
  /**
   * Nur nach ausdrücklichem Auftrag des Nutzers und nur mit nachgewiesenen Fähigkeiten
   * `compaction-request` und `compaction-completion` (M15, Ticket 71). Der Abschluss kommt als
   * Ereignis `compacted` mit derselben `requestId`. Kein echter Adapter bietet das heute an.
   */
  compact?(input: { sessionId: SessionId; requestId: string }): Acknowledgement
  /** „Für diese Session erlauben“ hält der Hauptprozess; der Anbieter sieht nur „approve“. */
  answer(input: ProviderAnswer): Acknowledgement
  close(sessionId: SessionId): Acknowledgement
  /**
   * Die Session wurde gelöscht: Der Anbieter entfernt, was er selbst zu ihr hält (bei Ollama den vollen Kontext,
   * ollama-integration/06, G10). Endet nie mit einer Ausnahme. Anbieter, deren Verlauf der fremden Laufzeit gehört,
   * haben das nicht.
   */
  forget?(sessionId: SessionId, threadId: NativeSnapshot['threadId']): Promise<void>
}
