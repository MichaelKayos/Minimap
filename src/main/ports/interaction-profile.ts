import type { Disposable } from './disposable'
import type { InteractionStore } from './interaction-store'
import type { ProfileDocument } from './profile-document'

/** Je Ordner ein Eintrag in einer Datei des Profils, ungelesen; die übrigen Ordner bleiben beim Schreiben. */
export interface FolderDocument {
  read(environmentPath: string): unknown
  update(environmentPath: string, change: (current: unknown) => unknown): { reason: 'storage' } | undefined
}

/** Ein `FolderDocument`, das jede geschriebene Änderung meldet. */
export interface WatchedFolderDocument extends FolderDocument {
  onChange(listener: () => void): Disposable
}

/** Was die Interaktionsseiten im Profil halten (agent-driven-interactions); nur für den Zusammenbau. */
export interface InteractionProfile {
  /** Die Fragen samt Antworten; `sameEnvironment` vergleicht gespeicherte und gefragte Umgebung. */
  questions(sameEnvironment: (stored: string, asked: string) => boolean): InteractionStore
  /** Die Wahl je Umgebung, ob Läufe den Server bekommen (Ticket 10). */
  settings: WatchedFolderDocument
  /** Verknüpfungen von Hand mit Feature und Ticket (Ticket 19). */
  links: ProfileDocument
  /** Angeheftete Fragen (Ticket 23). */
  pins: ProfileDocument
  /** Eigene Vorlagen (Ticket 23). */
  templates: ProfileDocument
  /** Eigene Komponenten (Ticket 59). */
  components: ProfileDocument
}
