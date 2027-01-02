/** Das Update der App auf dem Handy, nur beim Entwickeln (remote-control/122). */
export const remoteUpdateText = {
  /** Die offene Seite ist älter als die des Rechners (remote-control/123). */
  newer: 'Neue Fassung der Seite',
  loses: 'Ausgewählte Anhänge gehen verloren',
  reload: 'Neu laden',
  last: 'Letztes Update',
  failed: 'Gescheitert',
  running: 'Aktueller Stand',
  held: 'Updates angehalten',
  reason: {
    branch: 'Anderer Branch im Worktree',
    changes: 'Lokale Änderungen im Worktree',
    commits: 'Eigene Commits im Worktree',
    rewritten: 'Branch umgeschrieben',
    dependencies: 'Neue Abhängigkeiten installieren',
    paused: 'Am Rechner ausgeschaltet',
    backup: 'Chats nicht gesichert'
  },
  chats: 'Chats',
  chat: {
    corrupt: (count: number) => `${count} beschädigt`,
    'unsupported-version': (count: number) => `${count} brauchen eine neuere Version von Minimap`,
    incomplete: (count: number) => `${count} am Ende unvollständig`,
    'draft-versions': (count: number) => `${count} mit einem zweiten Entwurf aus einer älteren Version`,
    'two-versions': (count: number) => `${count} auch in einer älteren Version fortgesetzt`,
    'older-state': (count: number) => `${count} mit Angaben aus einer älteren Version`,
    unsure: () => 'Ältere Chats fehlen vielleicht. Am Rechner übernehmen',
    'next-start': () => 'Ältere Chats folgen beim nächsten Start',
    'copy-left': () => 'Gelöscht, Kopie in der alten Chatdatei',
    'not-imported': () => 'Neues aus einer älteren Version fehlt noch',
    'not-moved': () => 'Chats lassen sich gerade nicht speichern',
    'list-broken': () => 'Favoriten und Gruppen beschädigt, es gilt ein älterer Stand'
  }
}
