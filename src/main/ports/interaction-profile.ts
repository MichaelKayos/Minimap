import type { InteractionStore } from './interaction-store'

/**
 * Eine Datei der Interaktionsseiten im Profil, ungelesen: Das Fachmodul prüft, was es liest (Valibot), und fängt,
 * was beim Lesen oder Schreiben scheitert. `update` ändert die ganze Datei in einem Schritt.
 */
export interface ProfileDocument {
  read(): unknown
  update(change: (current: unknown) => unknown): void
}

/** Je Ordner ein Eintrag in einer Datei des Profils, ungelesen; die übrigen Ordner bleiben beim Schreiben. */
export interface FolderDocument {
  read(environmentPath: string): unknown
  update(environmentPath: string, change: (current: unknown) => unknown): { reason: 'storage' } | undefined
}

/** Was die Interaktionsseiten im Profil halten (agent-driven-interactions); nur für den Zusammenbau. */
export interface InteractionProfile {
  /** Die Fragen samt Antworten; `sameEnvironment` vergleicht gespeicherte und gefragte Umgebung. */
  questions(sameEnvironment: (stored: string, asked: string) => boolean): InteractionStore
  /** Die Wahl je Umgebung, ob Läufe den Server bekommen (Ticket 10). */
  settings: FolderDocument
  /** Verknüpfungen von Hand mit Feature und Ticket (Ticket 19). */
  links: ProfileDocument
  /** Angeheftete Fragen (Ticket 23). */
  pins: ProfileDocument
  /** Eigene Vorlagen (Ticket 23). */
  templates: ProfileDocument
  /** Eigene Komponenten (Ticket 59). */
  components: ProfileDocument
  /** Welche Session welche Datei für `--mcp-config` hat (Q96). */
  sessions: ProfileDocument
}
