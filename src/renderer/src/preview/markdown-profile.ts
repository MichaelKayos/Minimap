/** Nur die aufrufende Ansicht kennt die Herkunft eines Textes. Nie einen Pfad aus dem Markdown übernehmen. */
export interface MarkdownContext {
  profile: 'file' | 'chat' | 'ticket' | 'canvas' | 'inbox'
  /** Eindeutiger Dateipfad innerhalb der aktiven Umgebung. */
  path?: string | undefined
  /** Der Editor der Vorschau hat den Text zur Bearbeitung angenommen. */
  editable?: boolean
  pane?: string
}

export function markdownFeatures({ profile, path, editable }: MarkdownContext) {
  const local = !!path && profile !== 'inbox'
  return { local, editable: profile === 'file' && local && editable === true }
}
