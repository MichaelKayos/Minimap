import type { SessionMenuCommandId } from './commands'
import type { Failure } from './failure'
import type { Messages } from './i18n'
import type { SessionId } from './brands'
import type { SetupOrigin } from './git/worktree-setup'
import type { MinimapItemKind } from './sessions/minimap-item'
import type { ViewPlace } from './sessions/minimap-view'
import type { WokenBy } from './sessions/woken-by'

/** Die vier Status, der dringendste zuerst. */
export const sessionStatuses = ['needs-you', 'free', 'running', 'ended'] as const

export type SessionStatus = (typeof sessionStatuses)[number]

/**
 * Der Rang jedes Status, kleiner heißt dringender. Vollständig durch den Typ:
 * Ein neuer Status ohne Rang besteht die Typprüfung nicht. Wer sortiert, liest
 * diese Tabelle und für eine Session ohne Status `unknownRank`.
 */
export const sessionRank: Record<SessionStatus, number> = { 'needs-you': 0, free: 1, running: 2, ended: 4 }

/**
 * Der Rang für „Status unbekannt“ (kein Status, im Board `'none'`): hinter
 * den laufenden, vor den beendeten. Die einzige Regel dafür; Raster, Store,
 * Umschalter und Board lesen sie hier.
 */
export const unknownRank = 3

/** Wo die Session gerade läuft. */
export type SessionLocation = 'app' | 'terminal' | 'background' | 'nowhere'

/**
 * Läuft sie außerhalb der App, in einem Terminal, der Desktop-App oder VS Code?
 * Dann bedient man sie dort: Die Kachel zeigt weder ✎ noch ■.
 */
export function runsElsewhere(location: SessionLocation | undefined): boolean {
  return location === 'terminal'
}

/** Läuft sie im Hintergrund? Beim Ort *App* ist die App dort angehängt. */
export function runsInBackground(location: SessionLocation | undefined): boolean {
  return location === 'app' || location === 'background'
}

/** Aus welcher Oberfläche eine Session gestartet wurde. Unabhängig von Ort und Status. */
export type Origin = 'app' | 'vscode' | 'cli'

/** Die Herkunft zum `entrypoint` im Transkript: Alles außer App und VS Code gilt als CLI. */
export function originOfEntrypoint(entrypoint: unknown): Origin | undefined {
  if (typeof entrypoint !== 'string' || !entrypoint) return undefined
  if (entrypoint === 'claude-desktop' || entrypoint === 'claude-desktop-3p') return 'app'
  if (entrypoint === 'claude-vscode') return 'vscode'
  return 'cli'
}

/** Ein Programm, in dem eine Session ohne Terminal läuft. */
export type HostApp = 'desktop' | 'vscode'

/**
 * Warum sich eine Session gerade nicht umbenennen lässt, sonst `undefined`.
 * Laufend benennt sie sich nur selbst um, über `/rename` im Terminal der App.
 * Das tippt die App bei *frei*, *läuft* und *braucht dich*: `/rename` wirkt
 * auch mitten im Turn sofort. Vor dem Tippen muss das Terminal die leere
 * Eingabe zeigen; steht dort eine Erlaubnis-Abfrage, tippt die App nicht.
 * Von außen darf sie nur schreiben, wenn nichts läuft.
 * Der Grund steht in der Sprache von `m`.
 */
export function renameBlock(
  { location, status, hostApp }: Pick<Session, 'location' | 'status' | 'hostApp'>,
  m: Pick<Messages, 'failures'>
): string | undefined {
  const text = m.failures.renameBlock
  if (location === 'nowhere') return undefined
  if (location === 'app') {
    return status === 'free' || status === 'running' || status === 'needs-you' ? undefined : text.notFree
  }
  if (location === 'background') return text.notAttached
  if (location !== 'terminal') return text.unknownLocation
  return hostApp ? text.inHostApp(hostApp) : text.inTerminal
}

/** Was die Startseite über die Sessions einer Umgebung zeigt. */
export interface SessionOverview {
  count: number
  /** Der dringendste Status. Fehlt ohne Sessions oder wenn er noch offen ist. */
  status?: SessionStatus | undefined
}

/** Nach dem Pfad der Umgebung. */
export type SessionOverviews = Record<string, SessionOverview>

/**
 * Die Sessions einer Umgebung, wie sie ans Fenster gehen. `revision` zählt die
 * Sessions-Daten des Hauptprozesses je Stand hoch; ein größerer Wert ist neuer (architecture/82).
 */
export interface SessionList {
  revision: number
  sessions: Session[]
  /** Eine fehlgeschlagene Suche ist kein leeres Inventar. */
  unavailable?: true | undefined
  /** Die Konten, deren Sessions fehlen, weil ihr Ordner gerade nicht lesbar ist (mehrere-konten/03). */
  unreadAccounts?: string[] | undefined
  /** Nur ausdrücklich vom Anbieter bestätigte Löschungen. */
  deleted?: SessionId[] | undefined
}

/** Eine Session der Umgebung, so wie ihre Kachel sie zeigt. */
export interface Session {
  /** Der frühere Prozess ist noch nicht sicher beendet. */
  unclear?: true | undefined
  /** Ohne Art ist es eine bestehende Terminal-Session. */
  kind?: 'native' | 'terminal' | undefined
  providerId?: string | undefined
  /**
   * Das weitere Konto einer Session von Claude aus der Liste der CLI: die Kennung seiner Instanz (`claude:<uuid>`,
   * mehrere-konten/03). Fehlt beim ersten Konto und bei anderen Anbietern. Ein nativer Chat nennt sein Konto schon in
   * `providerId`.
   */
  account?: string | undefined
  /** Lokale Nummer für die Filter der App. Keine Kontokennung. */
  accountNumber?: number | undefined
  /** Text, Bezüge oder Folgeaufträge, auch wenn der Chat noch nicht geöffnet ist. */
  hasNativeDraft?: boolean | undefined
  historyUnsaved?: boolean | undefined
  id: SessionId
  /** Arbeitsordner. */
  cwd: string
  /** Der Worktree, in dem sie arbeitet, mit dem Pfad, wie Git ihn nennt; fehlt im Hauptordner und ohne Git. */
  worktree?: string | undefined
  /**
   * Ihr Worktree ist aufgeräumt oder als verwaister Eintrag entfernt
   * (worktree-management/11): nur lesbar, unter „n beendet“ mit dem Ort „Worktree entfernt“.
   */
  worktreeRemoved?: true | undefined
  /** Zeitpunkt der letzten Aktivität in Millisekunden seit 1970. */
  lastActivity: number
  /** Archivierte Sessions stehen nicht im Raster, sondern nur im Archiv. */
  archived: boolean
  // Was sich nicht feststellen lässt, fehlt.
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  /** Fehlt, wenn das Transkript sie nicht nennt. */
  origin?: Origin | undefined
  /** Der Autopilot hat sie gestartet (always-on-agents/06, Q17): Zusatz „automatisch“ an der Herkunft. */
  starter?: import('./agent-api/caller').StarterId | undefined
  automatic?: true | undefined
  /** Nur beim Ort *Terminal*: Dahinter steht kein Terminal, sondern dieses Programm. */
  hostApp?: HostApp | undefined
  /** Bei *braucht dich*: worauf sie wartet, wie `claude agents --json` es sagt (etwa `permission prompt`). */
  waitingFor?: string | undefined
  /** Bei `waitingFor: 'rate-limited'`: bis wann das Limit gilt (ms seit 1970), wenn der Anbieter es nannte (mehrere-konten/10). */
  limitUntil?: number | undefined
  /** Frühere IDs derselben Session, die jüngste zuerst. */
  replaces?: SessionId[] | undefined
  /** Die Session, aus der diese mit `claude --bg` gestartet wurde (ihre heutige ID). Fehlt, wenn das unbekannt ist. */
  startedFrom?: SessionId | undefined
  /** Die Sessions, aus denen sie abzweigte oder zusammengeführt wurde (remote-control/72). */
  origins?: SessionId[] | undefined
  title?: string | undefined
  model?: string | undefined
  lastMessage?: string | undefined
  /** Wann zuletzt jemand sprach, Mensch oder Agent, in Millisekunden seit 1970; eigene Vermerke des Anbieters zählen nicht. */
  lastMessageAt?: number | undefined
  /** Die letzten Nachrichten, die älteste zuerst. Für Kacheln ohne Terminal. */
  recentMessages?: string[] | undefined
  /** Der letzte Zug im heutigen Transkript endete mit einem Abbruch durch den Nutzer (Esc); für den Ausgang eines Auftrags (N11). */
  lastTurnInterrupted?: true | undefined
  /** Fehlt ohne Transkript: Dann lässt sich nichts über sie sagen. */
  subagents?: Subagent[] | undefined
}

/** Was ein Subagent gerade tut. */
export type SubagentStatus = 'running' | 'finished' | 'unknown'

/** Ein Helfer einer Session. */
export interface Subagent {
  id: string
  /** Nicht vertrauenswürdiger Text vom Model, nur als Text anzeigen. */
  name: string
  status: SubagentStatus
}

/** Eine Frage des Agents mit ihren Antworten, maskiert und gekürzt, nur zur Anzeige als Text. */
export interface OpenQuestion {
  question: string
  options: { label: string; description?: string | undefined }[]
}

/** Ein Eintrag aus Minimap an einer Nachricht; ohne `id` ist nicht bekannt, wo es ihn zu sehen gibt. `view` nur an der Ansicht. */
interface SentItem {
  kind: MinimapItemKind | 'view'
  id?: string | undefined
  title: string
  view?: ViewPlace | undefined
}

/** Ein Eintrag im Verlauf der Leseansicht. */
export type HistoryEntry =
  /** `images`: so viele Bilder trug die Nachricht. `woken`: Kein Mensch schrieb sie, Minimap weckte den Chat. */
  | {
      kind: 'message'
      role: 'user' | 'assistant'
      text: string
      /** Wann der Agent sie bekam oder begann, sie zu schreiben, in Millisekunden; fehlt, wo es niemand festhielt. */
      at?: number | undefined
      images?: number | undefined
      files?: string[] | undefined
      woken?: WokenBy[] | undefined
      /** Der Chat konnte Arbeitsstände nicht prüfen und ließ Quellen und Übergaben weg. */
      contextOmitted?: true | undefined
      /** Einträge aus Minimap und die Ansicht am Handy, die der Nutzer anhängte. */
      mentions?: SentItem[] | undefined
    }
  /**
   * Ein Werkzeug-Aufruf oder ein Subagent, eingeklappt mit seinem Namen. `target` nennt Datei, Befehl, Suchmuster oder
   * Adresse, maskiert und gekürzt, nur zur Anzeige; es fehlt, wenn der Anbieter oder der Aufruf keines nennt.
   * `questions` steht nur an einem Aufruf, der den Nutzer fragt und noch keine Antwort hat (remote-control/06).
   * `note`: warum Minimap den Aufruf selbst ablehnte (remote-control/200).
   */
  | {
      kind: 'tool'
      name: string
      subagent: boolean
      target?: string | undefined
      questions?: OpenQuestion[] | undefined
      note?: string | undefined
    }

/** Die Session mit dieser ID. Nach `/bg` kann es ihre frühere sein. */
export function sessionByAnyId<T extends Pick<Session, 'id' | 'replaces'>>(
  sessions: T[],
  sessionId: SessionId
): T | undefined {
  return sessions.find(({ id }) => id === sessionId) ?? sessions.find(({ replaces }) => replaces?.includes(sessionId))
}

/** Ergebnis von „Neue Session“. */
export type StartSessionResult = { ok: true; sessionId: SessionId } | StartSessionFailure

interface StartSessionFailure {
  ok: false
  failure: Failure
  /** Der Worktree, den dieser Start schon angelegt hat: Ein neuer Versuch startet darin, statt noch einen anzulegen. */
  worktree?: string | undefined
  /** Die Befehle der Vorbereitung, nach denen der Start fragt (Fehler `setup-approval`, Q34). */
  setup?: string[] | undefined
  /** Woher diese Befehle kommen (worktree-management/19): `.minimap/worktree.json` oder je Befehl seine Lockdatei. */
  setupOrigins?: SetupOrigin[] | undefined
  /** Der halb angelegte Worktree (Fehler `worktree-incomplete`, worktree-management/17): „Entfernen“ entfernt ihn. */
  incomplete?: string | undefined
  /** Git's erste Zeile, wenn Anlegen scheiterte (worktree-management/17). */
  gitMessage?: string | undefined
}

/**
 * Die Rückfrage vor dem Beenden. Der Hauptprozess entscheidet, ob sie nötig
 * ist; das Fenster zeigt sie in seiner Oberfläche und antwortet mit der Nummer.
 */
export interface StopQuestion {
  action?: string | undefined
  requestId: number
  message: string
  detail: string
}

/** Die Kennung im Register (`sessionMenuCommands`). */
type SessionMenuAction = SessionMenuCommandId

/** Ein Eintrag im Rechtsklick-Menü einer Kachel. */
export interface SessionMenuEntry {
  action: SessionMenuAction
  label: string
  enabled: boolean
}

/** Was im Rechtsklick-Menü einer Kachel gewählt wurde. */
export interface SessionMenuChoice {
  sessionId: SessionId
  action: SessionMenuAction
}

/** Ergebnis von „Fortsetzen“. */
export type ResumeSessionResult =
  /** Die Session kann jetzt in diesem Fenster angehängt werden. */
  | { outcome: 'resumed' }
  /** Ein anderes Fenster hat sie schon oder setzt sie gerade fort. */
  | { outcome: 'elsewhere' }
  | { outcome: 'failed'; failure: Failure }

/** Ergebnis von „Umbenennen“. */
export type RenameSessionResult = { ok: true } | { ok: false; failure: Failure }

/**
 * Ergebnis von „Beenden“. `stopped: false`: ohne Fehler nicht beendet, etwa
 * nach „Abbrechen“ in der Rückfrage oder weil die geprüfte ID nicht mehr läuft.
 */
export type StopSessionResult = { ok: true; stopped: boolean } | { ok: false; failure: Failure }

/** Ergebnis von „Archivieren“ im Session-Baum. */
export type ArchiveSessionResult = RenameSessionResult
