/** Fetch, Pull und Push in der Git-Leiste (git-integration/08, I4–I8, I14, I17, I22). */
export const gitSync = {
  fetch: 'Fetch',
  pull: 'Pull',
  push: 'Push',
  through: {
    title: 'Bis zu diesem Commit pushen?',
    action: 'Bis hier pushen',
    body: (hash: string, target: string) =>
      `Überträgt ${hash} und seine noch fehlenden Vorfahren nach ${target}. Spätere Commits bleiben lokal. Kein Force Push.`
  },
  pullCount: (count: number) => (count > 0 ? `Pull (${count})` : 'Pull'),
  pushCount: (count: number) => (count > 0 ? `Push (${count})` : 'Push'),
  pushUpstream: 'Push (Upstream setzen)',
  cancel: 'Abbrechen',
  dismiss: 'Hinweis schließen',
  /** Wann zuletzt geholt wurde (I7), etwa „Stand: vor 2 Std.“. */
  fetchedStand: (when: string) => `Stand: ${when}`,
  neverFetched: 'nie geholt',
  justNow: 'gerade eben',
  terminalLabel: 'Git-Terminal',
  /** Scheitert der Push nach „Commit & Push“, bleibt der Commit. */
  commitKept: 'Commit blieb bestehen',
  changed: {
    title: 'Geänderten Commit geprüft?',
    body: (commit: string, target: string) =>
      commit + ' weicht von der vorherigen Auswahl ab.\nNach ' + target + ' pushen?',
    action: 'Push'
  },
  force: {
    title: 'Push abgewiesen',
    body: (target: string, source: string, expected: string) =>
      target +
      '\nRemote-Stand ' +
      expected +
      ' durch ' +
      source +
      ' ersetzen? Nicht enthaltene Commits verlieren ihren Branch.',
    action: 'Force Push'
  },
  /** Wahl des Remotes beim ersten Push ohne Upstream, wenn mehrere Remotes da sind (I14). */
  targetPicker: {
    title: 'Push-Ziel wählen',
    body: (branch: string) => 'Ein Ziel für ' + branch + ' wählen. Nur dieser Branch wird aktualisiert.',
    label: 'Ziel',
    action: 'Push'
  },
  chooseTarget: 'Push · Ziel wählen …',
  remotePicker: {
    title: 'Remote für Push wählen',
    body: (branch: string) => `Für „${branch}“ ist noch kein Upstream gesetzt. Auf welches Remote soll gepusht werden?`,
    label: 'Remote',
    action: 'Push'
  }
}

export type GitSyncMessages = typeof gitSync
