/**
 * Das Workflow-Board: Features und Tickets aus Markdown-Dateien in der Umgebung
 * (.scratch/ai-workflow/spec.md). Pfade sind relativ zur Umgebung, mit `/`.
 */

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

/** Die bekannten Ticket-Typen. Andere zeigt das Board unverändert. */
/** Wie der Nutzer Boards sieht. Gilt für alle Boards und Fenster. */
export interface BoardPreferences {
  /** „Nur offene“: geschlossene Tickets ausblenden. */
  openOnly: boolean
  /** Spalten oder eine Liste. */
  layout: 'board' | 'list'
}

export const ticketTypes = ['task', 'bug', 'research', 'prototype', 'grilling', 'review'] as const

export const columnColors = ['slate', 'violet', 'blue', 'amber', 'teal', 'green'] as const
export type ColumnColor = (typeof columnColors)[number]

export interface WorkflowColumn {
  /** Bleibt bei Umbenennen und Umordnen gleich; steht als `stage` in Tickets. */
  id: string
  title: string
  color: ColumnColor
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
}

export interface Criterion {
  checked: boolean
  label: string
}

export interface Ticket {
  /** Relativ zur Umgebung, identifiziert die Karte. */
  path: string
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
  /** Nummern im selben Feature. */
  blockedBy: string[]
  criteria: Criterion[]
  references: string[]
  sessions: string[]
  /** Die Statuszeile vor dem Archivieren (Frontmatter `archived_from`), sonst leer. */
  archivedFrom: string
  markdown: string
  /** Kennzeichen des gelesenen Stands, für Schreiben ohne Überschreiben. */
  hash: string
}

export interface Feature {
  /** Ordnername. */
  id: string
  /** Ordner relativ zur Umgebung. */
  path: string
  title: string
  description: string
  hasSpec: boolean
  hasMap: boolean
  hasIssues: boolean
  /** Eingestellt: `Status: sunset` in `spec.md`. */
  sunset: boolean
  /** Der Grund dazu (`Sunset reason`), sonst leer. */
  sunsetReason: string
  /** Kennzeichen des gelesenen `spec.md`, leer ohne sie: für Bearbeiten ohne Überschreiben. */
  specHash: string
}

/** Warum der Basisordner nicht gelesen werden kann. */
export type RootProblem = 'invalid' | 'outside' | 'missing' | 'not-folder' | 'unreadable'

export interface WorkflowSnapshot {
  root: string
  problem?: RootProblem | undefined
  features: Feature[]
  tickets: Ticket[]
  /** Dateien, die sich nicht lesen ließen. Die übrigen Karten erscheinen trotzdem. */
  unreadable: string[]
}

/** Eine Änderung an einem Ticket, die der Hauptprozess auf den aktuellen Stand anwendet. */
export type TicketChange =
  | { kind: 'stage'; stage: string }
  /** `label` sagt, welches Kriterium gemeint ist; die Stelle allein kann sich verschoben haben. */
  | { kind: 'criterion'; index: number; label: string; checked: boolean }
  | { kind: 'addCriterion'; label: string }
  | { kind: 'removeCriterion'; index: number; label: string }
  | { kind: 'resolve' }
  /** Status `archived`; der bisherige bleibt in `archived_from` für `restore`. */
  | { kind: 'archive' }
  | { kind: 'restore' }
  /** Referenzen als Änderung, nicht als ganze Liste: Was andere ergänzt haben, bleibt. */
  | { kind: 'addReference'; path: string }
  | { kind: 'removeReference'; path: string }
  | { kind: 'linkSession'; sessionId: string; stage?: string | undefined }

export type TicketWriteResult =
  | { kind: 'saved'; ticket: Ticket }
  /** Die Datei hat sich seit dem gelesenen Stand geändert. Sie bleibt, wie sie ist. */
  | { kind: 'changed'; ticket?: Ticket | undefined }
  | { kind: 'refused'; reason: 'blocked' | 'criteria' | 'closed' | 'column' | 'outside' | 'unsupported' | 'gone' | 'limit' }
  | { kind: 'failed'; message: string }

/** Ergebnis von Einstellen und Wiederbeleben eines Features. `tickets`: so viele wurden `wontfix`. */
export type SunsetResult =
  | { kind: 'saved'; tickets: number }
  | { kind: 'refused'; reason: 'outside' | 'gone' }
  /** Teilzustand: `tickets` sind schon `wontfix`, `spec.md` ist unverändert. */
  | { kind: 'failed'; message: string; tickets: number }

/** Ergebnis von „Feature bearbeiten“. */
export type FeatureEditResult =
  | { kind: 'saved' }
  /** `spec.md` hat sich seit dem gelesenen Stand geändert. Sie bleibt, wie sie ist. */
  | { kind: 'changed' }
  | { kind: 'refused'; reason: 'outside' | 'gone' }
  | { kind: 'failed'; message: string }

export type CreateResult =
  /** `ticket`: beim neuen Feature das Ticket „Erstes Konzept“, falls es entstand. */
  | { kind: 'created'; path: string; ticket?: string | undefined }
  | { kind: 'exists'; path: string }
  | { kind: 'invalid'; reason: 'name' | 'reserved' | 'root' | 'sunset' }
  /** Teilzustand: Was schon angelegt ist, steht in `created`. */
  | { kind: 'failed'; message: string; created: string[] }
