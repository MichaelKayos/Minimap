/** Die Suche der App (suche/02): Overlay, Reiter, Gruppen. */
export const search = {
  journal: 'In nativen Sessions suchen',
  /** Titel des Befehls und Name der Lupe. */
  open: 'Suchen',
  /** Strg+F (suche/07): die Suche mit „Sessions“. */
  openSessions: 'Sessions suchen',
  /** Tooltip der Lupe: nur der Name und das Kürzel. */
  openTitle: (keys: string) => `Suchen (${keys})`,
  label: 'Suche',
  field: 'Suchen',
  placeholder: (folder: string) => `In „${folder}“ suchen`,
  placeholderStart: 'Suchen',
  close: 'Suche schließen',
  hits: 'Treffer',
  filters: 'Filter',
  noMatch: (query: string) => `Nichts passt zu „${query}“.`,
  /** Reiter „Text“ (suche/06): unter den Fundstellen. */
  textBusy: 'Suche läuft …',
  textFailed: 'Die Textsuche ist ausgefallen.',
  textMissing: 'Die Textsuche ist ausgefallen: ripgrep fehlt.',
  /**
   * Mit Chats (suche/08): „in 2 Dateien und 1 Chat“; ohne Dateien nur die Chats.
   * `more`: ripgrep hörte an der Grenze auf, „500+ Fundstellen“.
   */
  textFound: (lines: number, files: number, chats = 0, more = false) =>
    `${more ? `${lines}+ Fundstellen` : lines === 1 ? '1 Fundstelle' : `${lines} Fundstellen`} in ${[
      ...(files || !chats ? [files === 1 ? '1 Datei' : `${files} Dateien`] : []),
      ...(chats ? [chats === 1 ? '1 Chat' : `${chats} Chats`] : [])
    ].join(' und ')}`,
  /** Vor der Zeilennummer einer Fundstelle, für Screenreader. */
  textLine: (line: number) => `Zeile ${line}`,
  /** Statt der Zeile bei einem Chat (suche/08): die wievielte Nachricht. */
  textMessage: (index: number) => `Nachricht ${index}`,
  tabs: {
    all: 'Alle',
    sessions: 'Sessions',
    actions: 'Aktionen',
    tickets: 'Tickets',
    files: 'Dateien',
    chats: 'Chats',
    text: 'Text'
  },
  groups: {
    quick: 'Schnellaktionen',
    recent: 'Zuletzt verwendet',
    /** Auf der Startseite: die zuletzt geöffneten Ordner (Q26). */
    opened: 'Zuletzt geöffnet',
    sessions: 'Sessions',
    tickets: 'Tickets',
    files: 'Dateien',
    actions: 'Aktionen',
    chats: 'Chats',
    worktrees: 'Worktrees',
    shells: 'Terminals',
    folders: 'Ordner'
  },
  /** Zustand als Wort und Kontext der Treffer aus Sessions und Tickets (suche/03). */
  hit: {
    archived: 'archiviert',
    closed: 'geschlossen',
    feature: 'Feature',
    epic: 'Epic'
  },
  /** Der Link einer Gruppe unter „Alle“ in ihren Reiter. */
  more: (group: string) => `Alle ${group}`
}

export type SearchMessages = typeof search
