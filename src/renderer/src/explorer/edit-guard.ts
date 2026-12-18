/** Eine bestätigte Entscheidung, deren Wirkung bis zum Wechsel warten kann. */
export interface LeaveDecision {
  save?: () => Promise<boolean>
  finish?: () => void
}

/** Was eine offene Datei dem Fenster für die Rückfragen verrät. */
export interface EditGuard {
  /** Die Datei, relativ zur Umgebung. */
  path: string
  /** Der Name der Datei für die Rückfrage. */
  name: string
  /** Es gibt ungespeicherte Änderungen. */
  isDirty(): boolean
  /** Das automatische Speichern darf es versuchen: Es steht keine Entscheidung zur Änderung von außen aus. */
  canAutoSave(): boolean
  /** `true`: Nichts ist mehr ungespeichert. Meldungen zeigt die Datei selbst. */
  save(): Promise<boolean>
  /** Wie `save`, doch ohne Rückfrage: Hat sich die Datei geändert, bleibt es beim Hinweis. */
  autoSave(): Promise<boolean>
  /** Erst beim bestätigten Verwerfen der Datei die zugehörige lokale Sicherung entfernen. */
  discardDraft?: () => void
  /** Nur die zur Rückfrage gehörende Sicherung darf beim Fensterschluss weg. */
  draftRevision?: () => Promise<string | undefined>
  /** Die Änderungen, falls es welche gibt, so wie eine neue Ansicht der Datei sie übernimmt. */
  snapshot(): HeldDraft | undefined
}

/** Die Änderungen einer Ansicht, die ohne Rückfrage weichen musste, bis die Datei wieder aufgeht. */
export interface HeldDraft {
  draft: string
  base: { text: string | undefined; hash: string | null }
}
