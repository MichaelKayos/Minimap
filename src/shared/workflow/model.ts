/**
 * Das Workflow-Board: Features und Tickets aus Markdown-Dateien in der Umgebung
 * (.scratch/workflow-board/specs/ai-workflow.md). Pfade sind relativ zur Umgebung, mit `/`.
 */
import { childEntry, ROOT_ENTRY, sessionIdFrom, type EntryPath, type SessionId } from '../brands'
import type { FileProblem } from '../file-problem'
import type { InferOutput } from 'valibot'
import type { CheckPlan } from './check-plan'
import type { reportedEvidence } from './evidence'

/** Die Status des lokalen Trackers (docs/agents/triage-labels.md), dazu `claimed` und `resolved`. */
export const triageStatuses = [
  'needs-triage',
  'needs-info',
  'ready-for-agent',
  'ready-for-human',
  'wontfix',
  'claimed',
  'resolved'
] as const

export type TriageStatus = (typeof triageStatuses)[number]

/**
 * Die Status, die man in den Ticket-Details von Hand setzen kann
 * (workflow-board/43). `claimed` setzt eine Session, `resolved` und `archived`
 * haben eigene Aktionen.
 */
export const manualStatuses = ['needs-triage', 'needs-info', 'ready-for-agent', 'ready-for-human', 'wontfix'] as const
export type ManualStatus = (typeof manualStatuses)[number]

/** Die bekannten Ticket-Typen. Andere zeigt das Board unverändert. */
export const ticketTypes = ['task', 'bug', 'research', 'prototype', 'grilling', 'review'] as const

/**
 * Die Töne der Spalten: nur Stufen-Töne. Gelb, Blau, Grün und Grau bedeuten
 * im ganzen Workflow den Status einer Session (DESIGN.md, „The Colour Is State
 * Rule“). Die Reihenfolge ist auch die, in der neue Spalten und umgestellte
 * alte Farben einen Ton bekommen.
 */
export const columnColors = ['slate', 'violet', 'teal', 'orchid', 'moss', 'stone'] as const
export type ColumnColor = (typeof columnColors)[number]

/** Frühere Spaltenfarben in Status-Tönen. `normalizeConfig` stellt sie auf Stufen-Töne um. */
export const legacyColumnColors = ['blue', 'amber', 'green'] as const
export type LegacyColumnColor = (typeof legacyColumnColors)[number]

export interface WorkflowColumn {
  /** Bleibt bei Umbenennen und Umordnen gleich; steht als `stage` in Tickets. */
  id: string
  title: string
  color: ColumnColor
}

/**
 * Ein Epic: eine Gruppe von Features, nur als Ansicht (workflow-board/48).
 * Die Zuordnung steht als `epic: "<id>"` in der `spec.md` eines Features,
 * hier nur Titel, Beschreibung und Reihenfolge.
 */
export interface WorkflowEpic {
  /** Entsteht beim Anlegen aus dem Titel und bleibt danach fest, wie die `id` einer Spalte. */
  id: string
  title: string
  /** Ein Satz ohne Markdown, leer ohne Beschreibung. */
  description: string
  /**
   * Die Priorität seiner Features (workflow-board/60): Feature-IDs in ihrer
   * Reihenfolge, nur Reihenfolge; dazu gehört ein Feature allein über `epic:`.
   */
  features: string[]
}

/** Was die App je Umgebung speichert. */
export interface WorkflowConfig {
  /** Der Basisordner der Features, relativ zur Umgebung, ohne `/` am Ende. */
  root: string
  columns: WorkflowColumn[]
  /** Spalte je Tracker-Status. */
  mapping: Record<TriageStatus, string>
  /** Für einen fehlenden oder unbekannten Status. */
  fallback: string
  /** Wohin ein Ticket beim Session-Start wechseln kann. `''`: Spalte behalten. */
  sessionTarget: string
  /** Vorlage für die erste Nachricht einer Session aus einem Ticket. */
  prompt: string
  /** Ob „Neues Ticket“ gleich eine Session an dem neuen Ticket startet. */
  ticketSession: boolean
  /**
   * Ob „Neues Feature“ gleich das Ticket „Erstes Konzept“ anlegt und dazu eine
   * Session startet, die das Feature mit dem Nutzer klärt.
   */
  featureSession: boolean
  /** Vorlage für die erste Nachricht dieser Session. */
  featurePrompt: string
  /** Vorlage für die erste Nachricht von „Neue Session“ im Board eines Features. */
  boardPrompt: string
  /** Die Epics in der Reihenfolge der Übersicht. */
  epics: WorkflowEpic[]
  /** Die Priorität der Features ohne Epic (workflow-board/60), als Feature-IDs. */
  looseFeatures: string[]
  /**
   * Voreinstellung (worktree-management/05): Neue Sessions starten in einem
   * neuen Worktree, wenn Ticket und Feature keinen haben. Ab Werk aus.
   */
  worktreeDefault: boolean
  /**
   * Der Ort der Worktrees (Q20), absolut oder relativ zum Ordner; leer: ab Werk
   * neben dem Ordner unter `<Ordnername>.worktrees`.
   */
  worktreeLocation: string
}

/**
 * Woher die Workflow-Konfiguration kommt (workflow-board/41): `repo` aus
 * `.minimap/workflow.json` im Ordner, für alle im Team; `local` aus den
 * Einstellungen der App auf diesem Rechner.
 */
export type ConfigSource = 'repo' | 'local'

/** Der Ort der Konfiguration im Ordner, fest, auch wenn sie einen anderen Basisordner nennt. */
export const REPO_CONFIG_PATH = childEntry(ROOT_ENTRY, '.minimap', 'workflow.json')

/** Die Fassung des Formats von `.minimap/workflow.json`. */
export const REPO_CONFIG_VERSION = 1

/**
 * Die Session-IDs aus `sessions:` im Frontmatter (architecture/102): ohne Doppelte,
 * als Marke über das Schema; was keine ID ist, fällt weg.
 */
export function sessionIdsIn(values: readonly string[]): SessionId[] {
  return [...new Set(values.flatMap((value) => sessionIdFrom(value) ?? []))]
}

/** Die Konfiguration einer Umgebung und woher sie kommt. */
export interface WorkflowConfigState {
  config: WorkflowConfig
  source: ConfigSource
  /** Bei `repo`: Kennzeichen des gelesenen Stands der Datei, für Speichern ohne Überschreiben. */
  hash?: string | undefined
  /**
   * Es gibt `.minimap/workflow.json`, aber sie taugt nicht: kein gültiges JSON
   * (`invalid`) oder eine unbekannte Fassung (`version`). Dann gilt die lokale.
   */
  problem?: 'invalid' | 'version' | undefined
}

/** Ein `##`-Abschnitt eines Tickets vor den Kriterien, etwa „Was passiert“ eines Bugs. */
export interface TicketSection {
  heading: string
  /** Der Text darunter, ohne Leerzeilen am Rand. */
  body: string
}

export interface Criterion {
  checked: boolean
  label: string
  plan?: CheckPlan | undefined
  evidence?: InferOutput<typeof reportedEvidence>[] | undefined
}

export interface Ticket {
  /** Relativ zur Umgebung, identifiziert die Karte; markiert beim Lesen (architecture/103). */
  path: EntryPath
  /** Ordnername des Features. */
  feature: string
  /** Die Nummer aus dem Dateinamen, mindestens zweistellig. */
  number: string
  title: string
  description: string
  type: string
  /** Das Statuswort in Kleinbuchstaben, leer ohne verwertbaren Status. */
  status: string
  /** Die ganze Statuszeile, auch mit Kommentar dahinter. */
  statusText: string
  /** Spalten-ID aus dem Frontmatter. */
  stage: string
  /** Direkter Verweis auf eine Definition im Produktmodell derselben Umgebung. */
  studio?: string
  /** Abhängigkeiten: `04` im selben Feature, `sessions/28` in einem anderen (siehe `blockerId`). */
  blockedBy: string[]
  criteria: Criterion[]
  references: string[]
  /** Die IDs aus `sessions:`, als Marke gelesen (`sessionIdsIn`). */
  sessions: SessionId[]
  /** Die Statuszeile vor dem Archivieren (Frontmatter `archived_from`), sonst leer. */
  archivedFrom: string
  /** Die Statuszeile vor dem Schließen (Frontmatter `resolved_from`), für „Wieder öffnen“, sonst leer. */
  resolvedFrom: string
  /** Die Statuszeile vor dem Einstellen des Features (Frontmatter `sunset_from`), für „Wiederbeleben“, sonst leer. */
  sunsetFrom: string
  /** Die `##`-Abschnitte vor den Kriterien, ohne „Comments“; bei einem Bug „Was passiert“ und folgende. */
  sections: TicketSection[]
  /** Der Text unter `## Comments`, ohne Überschrift, leer ohne den Abschnitt. */
  comments: string
  markdown: string
  /** Kennzeichen des gelesenen Stands, für Schreiben ohne Überschreiben. */
  hash: string
  /**
   * Der Ordner des Worktrees, aus dem diese Fassung stammt (worktree-management/12); fehlt sie, gilt
   * die im Hauptordner. Dorthin geht auch jedes Schreiben der App an diesem Ticket.
   */
  worktree?: string | undefined
}

export interface Feature {
  /** Ordnername. */
  id: string
  /** Ordner relativ zur Umgebung; markiert beim Lesen (architecture/103). */
  path: EntryPath
  title: string
  description: string
  hasSpec: boolean
  hasMap: boolean
  hasIssues: boolean
  /** Eingestellt: `Status: sunset` in `spec.md`. */
  sunset: boolean
  /** Der Grund dazu (`Sunset reason`), sonst leer. */
  sunsetReason: string
  /**
   * Die Epic-ID aus `epic:` im Frontmatter von `spec.md`, wie sie dort steht;
   * leer ohne die Zeile oder ohne `spec.md`. Ob es dazu einen Eintrag in
   * `WorkflowConfig.epics` gibt, sagt `featureEpic` (`epics.ts`).
   */
  epic: string
  /** Verweise der spec.md auf Produktideen, auch auf noch fehlende Dateien. */
  ideas?: string[]
  studio?: string
  /** Das Feature „Ohne Feature“ (`imported_bucket: "without-feature"` in `spec.md`, releases/09). */
  withoutFeature?: true
  /**
   * Sessions, die am Feature selbst hängen (`sessions:` im Frontmatter von
   * `spec.md`, sessions/54), ohne Doppelte; leer ohne die Zeile.
   */
  sessions: SessionId[]
  /** Kennzeichen des gelesenen `spec.md`, leer ohne sie: für Bearbeiten ohne Überschreiben. */
  specHash: string
  /**
   * Für den Autopilot markiert (always-on-agents/20, Q86, Q93): `autopilot: true`
   * im Frontmatter von `spec.md`. Ohne die Zeile, ohne `spec.md` und bei jedem
   * anderen Wert aus. Der Wächter holt nur Tickets markierter Features.
   */
  autopilot: boolean
  /** Als Fastlane markiert (workflows/87): `fastlane: true`, gelesen wie `autopilot`. */
  fastlane: boolean
}

/** Die Markierungen eines Features: je ein Schlüssel im Frontmatter seiner `spec.md`, an nur mit bloßem `true`. */
export const FEATURE_MARKS = ['autopilot', 'fastlane'] as const
export type FeatureMark = (typeof FEATURE_MARKS)[number]

/** Warum der Basisordner nicht gelesen werden kann. */
export type RootProblem = 'invalid' | 'outside' | 'missing' | 'not-folder' | 'unreadable'

export interface WorkflowSnapshot {
  /** Lokaler Eintritt in die Prüfspalte je Ticketpfad (Millisekunden). */
  reviewSince?: Record<string, number> | undefined
  root: string
  problem?: RootProblem | undefined
  features: Feature[]
  tickets: Ticket[]
  /** Dateien, die sich nicht lesen ließen. Die übrigen Karten erscheinen trotzdem. */
  unreadable: string[]
  /**
   * Mit Worktrees (worktree-management/12): die Tickets, deren Fassung aus einem Worktree stammt und die im
   * Hauptordner erledigt sind (geschlossen, auch archiviert nach dem Schließen). Für jedes `Blocked by`
   * (`openBlockers`): Nur so zählt ein Blocker mit Worktree als erledigt (always-on-agents Q50, Q58).
   */
  doneInMain?: string[] | undefined
}

/** Ein Stand, wie er ans Fenster geht: `revision` zählt je Fenster hoch, ein größerer Wert ist neuer (architecture/82). */
export type PublishedWorkflowSnapshot = WorkflowSnapshot & { revision: number }

/**
 * Eine Änderung an einem Ticket, die der Hauptprozess auf den aktuellen Stand anwendet. Die schmale Fassung der API v1
 * ist `TicketChange` in `extension-api/api.ts` (erweiterungen/34).
 */
export type BoardTicketChange =
  | { kind: 'stage'; stage: string }
  /** `label` sagt, welches Kriterium gemeint ist; die Stelle allein kann sich verschoben haben. */
  | { kind: 'criterion'; index: number; label: string; checked: boolean }
  | { kind: 'criterionPlan'; index: number; label: string; plan: CheckPlan | null }
  | { kind: 'addCriterion'; label: string; plan?: CheckPlan | undefined }
  | { kind: 'removeCriterion'; index: number; label: string }
  /** Status `resolved`; der bisherige bleibt in `resolved_from` für `reopen`. */
  | { kind: 'resolve' }
  /** Holt ein geschlossenes Ticket zurück: Status aus `resolved_from`, sonst `needs-triage`. */
  | { kind: 'reopen' }
  /** Status `archived`; der bisherige bleibt in `archived_from` für `restore`. */
  | { kind: 'archive' }
  | { kind: 'restore' }
  /** Referenzen als Änderung, nicht als ganze Liste: Was andere ergänzt haben, bleibt. */
  | { kind: 'addReference'; path: string }
  | { kind: 'removeReference'; path: string }
  | { kind: 'linkSession'; sessionId: SessionId; stage?: string | undefined }
  /**
   * Löst eine Session vom Ticket (sessions/55), unter allen ihren IDs (heutige
   * und frühere). Die Spalte bleibt; wird die Liste leer, fällt das Feld weg.
   */
  | { kind: 'unlinkSession'; sessionIds: SessionId[] }
  /**
   * Setzt den Status von Hand (workflow-board/43). Ein Kommentar hinter dem
   * Statuswort bleibt; `stage` entfällt, damit die Karte dem Status folgt.
   */
  | { kind: 'status'; status: ManualStatus }

export type TicketWriteResult =
  | { kind: 'saved'; ticket: Ticket }
  /** Die Datei hat sich seit dem gelesenen Stand geändert. Sie bleibt, wie sie ist. */
  | { kind: 'changed'; ticket?: Ticket | undefined }
  /** `triage`: Ein Ticket in der Triage darf nicht über die Klärungs-Spalten hinaus (`moveRefusal`). */
  /** `sunset`: Das Feature ist eingestellt; der Status bleibt (workflow-board/43). */
  | {
      kind: 'refused'
      reason:
        | 'blocked'
        | 'criteria'
        | 'closed'
        | 'column'
        | 'triage'
        | 'outside'
        | 'unsupported'
        | 'gone'
        | 'limit'
        | 'sunset'
    }
  | ({ kind: 'failed' } & FileProblem)

/**
 * Ergebnis von Einstellen und Wiederbeleben eines Features. `tickets`: beim
 * Einstellen so viele wurden `wontfix`, beim Wiederbeleben so viele bekamen
 * ihren Status aus `sunset_from` zurück.
 */
export type SunsetResult =
  | { kind: 'saved'; tickets: number }
  | { kind: 'refused'; reason: 'outside' | 'gone' }
  /**
   * Teilzustand. Einstellen: `tickets` sind schon `wontfix`, `spec.md` ist
   * unverändert. Wiederbeleben: `spec.md` ist wieder aktiv, `tickets` sind
   * schon zurückgesetzt.
   */
  | ({ kind: 'failed'; tickets: number } & FileProblem)

/** Ergebnis von „Feature bearbeiten“. */
export type FeatureEditResult =
  | { kind: 'saved' }
  /** `spec.md` hat sich seit dem gelesenen Stand geändert. Sie bleibt, wie sie ist. */
  | { kind: 'changed' }
  | { kind: 'refused'; reason: 'outside' | 'gone' }
  | ({ kind: 'failed' } & FileProblem)

/** Ergebnis von „Features zuordnen“: je Feature, was mit seiner `spec.md` geschah. */
export interface EpicAssignment {
  feature: string
  result: FeatureEditResult
}

/** Ergebnis beim Schalten einer Markierung (`FeatureMark`): je Feature, was mit seiner `spec.md` geschah. */
export interface FeatureMarkWrite {
  feature: string
  result: FeatureEditResult
}

export type CreateResult =
  /** `ticket`: beim neuen Feature das Ticket „Erstes Konzept“, falls es entstand. */
  | { kind: 'created'; path: string; ticket?: string | undefined }
  | { kind: 'exists'; path: string }
  /** `image`: Ein Bild hat einen Typ, den der Inhalt nicht trägt, oder hängt an keinem Bug (workflow-board/42). */
  | { kind: 'invalid'; reason: 'name' | 'reserved' | 'root' | 'sunset' | 'image' }
  /** Teilzustand: Was schon angelegt ist, steht in `created`. */
  | ({ kind: 'failed'; created: string[] } & FileProblem)

/**
 * Ein Bild für ein neues Bug-Ticket, etwa ein Screenshot aus der
 * Zwischenablage (workflow-board/42). Die Bytes gehen als `Uint8Array` über IPC.
 */
export interface TicketImage {
  type: TicketImageType
  data: Uint8Array
}

/** Was ein Bild am Ticket sein darf. */
export const ticketImageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
export type TicketImageType = (typeof ticketImageTypes)[number]

/** Die Endung der Datei je Typ. */
export const ticketImageExtensions: Record<TicketImageType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
}

/** Höchstens so groß ist ein Bild, und so viele hat ein neues Ticket höchstens. */
export const MAX_TICKET_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_TICKET_IMAGES = 5

/** Bildadresse in den Ticket-Details oder der Grund, warum das Bild fehlt. */
export type TicketImageFile =
  | { kind: 'image'; url: string }
  /** `missing`: Die Datei gibt es nicht. `refused`: Pfad außerhalb des Ordners oder kein erlaubter Typ. `tooLarge`: über `MAX_TICKET_IMAGE_BYTES`. */
  | { kind: 'missing' | 'refused' | 'tooLarge' }
