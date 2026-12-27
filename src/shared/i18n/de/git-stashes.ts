/** Die Stashes in der Git-Leiste (git-integration/10, I15): Abschnitt, Anlegen, Anwenden, Löschen und die Rückfragen. */
export const gitStashes = {
  title: 'Stashes',
  none: 'keine',
  /** Ein Stash ohne eigene Nachricht („WIP on …“). */
  wip: (branch: string | null) => (branch ? `WIP auf ${branch}` : 'WIP'),
  detached: 'losgelöst',
  row: (index: number) => `Stash ${index}`,
  files: (count: number) => (count === 1 ? '1 Datei' : `${count} Dateien`),
  moreFiles: (count: number) => `+${count} weitere`,
  diffOrigin: (index: number) => `stash@{${index}}`,
  create: {
    button: 'Stash anlegen …',
    title: 'Stash anlegen',
    message: 'Nachricht (optional)',
    changes: 'Änderungen',
    untracked: 'Nicht verfolgte Dateien kommen mit.',
    sessions: 'Sessions im Ordner',
    submit: 'Stash anlegen',
    running: 'Legt an …'
  },
  apply: 'Anwenden',
  pop: 'Anwenden und entfernen',
  drop: 'Löschen …',
  dropTitle: (index: number) => 'stash@{' + index + '} endgültig löschen?',
  dropAction: 'Stash löschen',
  refused: 'Stash konnte nicht überprüft werden. Bitte erneut auswählen.',
  /** Die Sessions in der Rückfrage (I4), etwa „1 Session arbeitet in diesem Ordner: Leiste bauen“. */
  sessionsNamed: (sentence: string, names: string) => `${sentence}: ${names}`,
  unnamedSession: 'Unbenannte Session',
  /** Wie die letzte Aktion an einem Stash endete, wenn nicht gut, als Wort. */
  outcome: (word: string) => `Stash: ${word}`,
  gone: 'Den Stash gibt es nicht mehr.'
}

export type GitStashesMessages = typeof gitStashes
