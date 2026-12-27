/** Pull bei Divergenz und Konflikte nach Merge oder Rebase (git-integration/09, I4, I8, I9, I23). */
import type { OpenOperation } from '../../git/git-actions'

const operationName = (operation: OpenOperation): string => (operation === 'rebase' ? 'Rebase' : 'Merge')

/** Formatiert Kopf, Dateiliste und Abschluss für den Konflikt-Auftrag an Claude. */
export function formatConflictPrompt(
  paths: readonly string[],
  branch: string | null,
  upstream: string | null,
  intro: (context: string) => string,
  outro: string
): string {
  const context = branch && upstream ? ` (${branch} ← ${upstream})` : branch ? ` (${branch})` : ''
  const files = paths.map((path) => `- ${path}`).join('\n')
  return `${intro(context)}\n${files}\n\n${outro}`
}

export const gitConflicts = {
  /** Gruppe „Konflikte“ unter „Änderungen“ (I23). */
  groupTitle: 'Konflikte',
  /** ＋ an einer Konflikt-Datei merkt sie als gelöst vor (`git add`, I23). */
  resolve: 'Als gelöst vormerken',
  /** Kopfzeile über „Konflikte“: „Merge läuft – 2 Konflikte“ bzw. „Merge läuft – Konflikte gelöst“ (I9, I23). */
  operationStatus: (operation: OpenOperation, conflicts: number): string => {
    const running = operation === 'rebase' ? 'Rebase läuft' : 'Merge läuft'
    if (conflicts === 0) return `${running} – Konflikte gelöst`
    const count = conflicts === 1 ? '1 Konflikt' : `${conflicts} Konflikte`
    return `${running} – ${count}`
  },
  /** Dialog bei auseinandergelaufenen Branches beim Pull (I8). */
  diverged: {
    title: 'Auseinandergelaufen',
    body: (upstream: string | null): string =>
      upstream
        ? `Der Branch und ${upstream} sind auseinandergelaufen und lassen sich nicht vorspulen.`
        : 'Der lokale Branch und sein Upstream sind auseinandergelaufen und lassen sich nicht vorspulen.',
    local: 'Lokal',
    upstreamFallback: 'Upstream',
    merge: 'Mergen',
    rebase: 'Rebasen'
  },
  /** Leiste unten statt des Commit-Felds während Merge oder Rebase (I9, I23). */
  dock: {
    abort: 'Abbrechen',
    solveWithClaude: 'Mit Claude lösen',
    continue: 'Fortsetzen',
    mergeMessageLabel: 'Nachricht des Merge-Commits',
    mergeMessage: (branch: string | null, upstream: string | null): string => {
      if (upstream && branch) return `Merge ${upstream} in ${branch}`
      if (upstream) return `Merge ${upstream}`
      return 'Merge-Commit'
    },
    steps: {
      abort: 'Abbrechen',
      continue: 'Fortsetzen'
    }
  },
  /** Destruktive Rückfrage vor `merge --abort` bzw. `rebase --abort` (I4, I9). */
  abortConfirm: {
    title: (operation: OpenOperation): string => `${operationName(operation)} abbrechen?`,
    body: (operation: OpenOperation, openConflicts: number): string => {
      const base = `Der laufende ${operationName(operation)} wird abgebrochen und der Branch auf den Stand davor zurückgesetzt.`
      return openConflicts === 0 ? `${base} Bereits gelöste Konflikte gehen dabei verloren.` : base
    },
    action: (operation: OpenOperation): string => `${operationName(operation)} abbrechen`
  },
  /** Session-Auftrag für „Mit Claude lösen“ im Hauptordner (I9). */
  claude: {
    sessionName: 'Konflikte lösen',
    prompt: (
      operation: OpenOperation,
      paths: readonly string[],
      branch: string | null,
      upstream: string | null
    ): string =>
      formatConflictPrompt(
        paths,
        branch,
        upstream,
        (context) => `Löse die ${operationName(operation)}-Konflikte${context} in den folgenden Dateien:`,
        `Entferne alle Konfliktmarker, prüfe das Ergebnis und merke jede gelöste Datei mit \`git add\` vor. Führe \`git ${operation} --continue\` noch nicht aus, damit ich das Ergebnis prüfen kann.`
      )
  }
}

export type GitConflictsMessages = typeof gitConflicts
