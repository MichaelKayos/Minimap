/** Vormerken und Commit in der Git-Leiste (git-integration/05, I10, I17): Knöpfe an den Dateien, das Commit-Feld und die Rückfrage vor Amend (I22). */
export const gitCommit = {
  stage: 'Vormerken',
  unstage: 'Zurücknehmen',
  stageAll: 'Alle vormerken',
  unstageAll: 'Alle zurücknehmen',
  /** Das Commit-Feld fest am unteren Rand der Leiste. */
  field: 'Commit',
  message: 'Nachricht',
  messageLabel: 'Commit-Nachricht',
  commit: (staged: number) => (staged > 0 ? `Commit (${staged})` : 'Commit'),
  more: 'Weitere Commit-Aktionen',
  menu: {
    commit: 'Commit',
    commitPush: 'Commit & Push',
    amend: 'Letzten Commit ändern (Amend)'
  },
  /** Was nicht gelang, mit dem Grund als Wort (`gitActions.reasons`). */
  steps: {
    stage: 'Vormerken',
    unstage: 'Zurücknehmen',
    commit: 'Commit',
    amend: 'Amend',
    push: 'Push nach dem Commit'
  },
  failure: (step: string, reason: string) => `${step}: ${reason}`,
  refused: 'Stand oder Ziel geändert. Bitte erneut prüfen.',
  unavailable: 'Kein bestätigter Stand. Bitte erneut prüfen.',
  pushFailed: (reason: string) => 'Commit bleibt erhalten · ' + reason,
  amendWarning: {
    title: 'Letzten Commit ändern?',
    body: (branch: string, head: string) =>
      branch +
      ' · ' +
      head +
      '\nDer Commit ist veröffentlicht oder sein Veröffentlichungsstand ist unklar. Ein späterer Push kann einen Force Push erfordern.',
    action: 'Commit ändern'
  }
}
