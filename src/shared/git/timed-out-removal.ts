/**
 * „Erneut versuchen“ nach einem Zeitlimit beim Entfernen (worktree-management/18):
 * `git worktree remove` lief zu lange und wurde beendet, der Ordner kann halb
 * gelöscht sein. Git hatte ihn vorher sauber genannt; was fehlt, hat Git selbst
 * gelöscht. Ohne Rückweg sagte jeder neue Versuch „nicht mehr sauber“. Reine
 * Entscheidung; Fälle in `fixtures/git/timed-out-removal.json`.
 */
import { parseCheckoutStatus } from './checkout-status'

/**
 * Nennt `git status --porcelain=v2 --branch -z` nur gelöschte Dateien, nichts
 * Neues, nichts Geändertes, nichts Vorgemerktes? Unlesbar: nein.
 */
export function onlyDeletions(output: string): boolean {
  if (!parseCheckoutStatus(output)) return false
  return output
    .split('\0')
    .filter((record) => record !== '' && !record.startsWith('# '))
    .every((record) => record.startsWith('1 .D '))
}

/** Was der neue Versuch frisch feststellt. */
export interface RetryFacts {
  /** Führt Git den Worktree noch? */
  listed: boolean
  /** Liegt im Ordner noch die Datei `.git`, die ihn mit dem Repo verbindet? */
  linked: boolean
  /** Nennt `git status` darin nur gelöschte Dateien (`onlyDeletions`)? */
  deletionsOnly: boolean
  /** Hält ihn etwas, auch eine freie Session (`heldAtAll`)? */
  held: boolean
  /** Gibt es andere Einträge, die `worktree prune` mitnähme? */
  otherPrunable: boolean
}

/**
 * Der nächste Schritt: `done` Git führt ihn nicht mehr (der Ordner ist weg),
 * `force` `worktree remove --force` (nur gelöschte Dateien, sonst nichts),
 * `prune` die Datei `.git` fehlt, `worktree prune` nimmt nur diesen Eintrag;
 * sonst der Grund: `running` etwas hält ihn, `changed` darin ist etwas neu
 * oder geändert, oder `prune` nähme andere Einträge mit.
 */
export function retryStep({
  listed,
  linked,
  deletionsOnly,
  held,
  otherPrunable
}: RetryFacts): 'done' | 'force' | 'prune' | 'running' | 'changed' {
  if (!listed) return 'done'
  if (held) return 'running'
  if (linked) return deletionsOnly ? 'force' : 'changed'
  return otherPrunable ? 'changed' : 'prune'
}
