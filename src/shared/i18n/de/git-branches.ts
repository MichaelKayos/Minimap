/** Branches in der Git-Leiste (git-integration/11, I11, I12, I17–I19, I24, I25). */
export const gitBranches = {
  menuButton: 'Branch-Menü',
  remoteBranches: 'Remote-Branches',
  remoteCount: (count: number) => `origin ${count}`,
  newBranch: 'Neuer Branch …',
  localHeading: 'Lokal',
  noLocal: 'Keine lokalen Branches.',
  inWorktree: (name: string) => `in Worktree ${name}`,
  deleteBranchLabel: (name: string) => `${name} löschen`,
  deleteDisabledCurrent: 'Ausgecheckt',
  deleteDisabledWorktree: (name: string) => `In Worktree ${name}`,
  stashSwitch: {
    title: (branch: string) => `Zu ${branch} wechseln?`,
    body: (from: string | null) =>
      from
        ? `Offene Änderungen im Arbeitsordner stehen dem Wechsel im Weg. In einen Stash für „${from}“ legen und wechseln?`
        : 'Offene Änderungen im Arbeitsordner stehen dem Wechsel im Weg. In einen Stash legen und wechseln?',
    action: 'Stashen & wechseln',
    stashMessage: (from: string | null) => (from ? `Minimap: Wechsel von ${from}` : 'Minimap: Wechsel')
  },
  restoreStash: {
    title: 'Stash wieder anwenden?',
    body: (index: number, label: string, branch: string) =>
      `„${label}“ (stash@{${index}}) auf „${branch}“ wieder anwenden? Nach erfolgreicher Anwendung wird der Stash entfernt.`,
    action: 'Anwenden und entfernen'
  },
  create: {
    title: 'Neuer Branch',
    from: 'Von',
    nameLabel: 'Name',
    namePlaceholder: 'feature/…',
    invalidName: 'Ungültiger Branch-Name.',
    submit: 'Anlegen und wechseln',
    running: 'Legt an …'
  },
  deleteLocal: {
    title: (branch: string) => `${branch} löschen?`,
    body: (branch: string) => `Der lokale Branch „${branch}“ wird gelöscht (git branch -d).`,
    action: 'Löschen',
    notMergedTitle: (branch: string) => `${branch} ist nicht zusammengeführt`,
    notMergedBody: (branch: string) =>
      `Der Branch „${branch}“ enthält Commits, die nicht zusammengeführt sind. Beim Löschen mit git branch -D gehen sie verloren.`,
    notMergedAction: 'Trotzdem löschen (-D)'
  },
  remote: {
    title: 'Remote-Branches',
    remoteName: 'origin',
    count: (count: number) => (count === 1 ? '1 Branch' : `${count} Branches`),
    fetch: 'Fetch',
    empty: 'Keine Branches auf origin.',
    columns: {
      branch: 'Branch',
      local: 'Lokal',
      lastCommit: 'Letzter Commit',
      actions: 'Aktionen'
    },
    checkout: 'Auschecken',
    delete: 'Löschen',
    defaultLocked: 'Standard-Branch von origin',
    deleteTitle: (branch: string) => 'origin/' + branch + ' löschen?',
    deleteBody: (tip: string) =>
      'Der Remote-Branch mit Stand ' + tip + ' wird gelöscht. Lokale Branches bleiben, ihr Upstream-Ziel entfällt.',
    manage: 'Branches verwalten auf ',
    deleteUnavailable: 'Standardbranch beim Löschen nicht sicher geschützt. Beim Git-Anbieter löschen.'
  },
  outcome: (word: string) => `Branch: ${word}`
}

export type GitBranchesMessages = typeof gitBranches
