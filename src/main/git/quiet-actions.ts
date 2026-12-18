/**
 * Die Aktionen der Git-Leiste ohne Terminal (ADR 0022): je Aktion der Befehl
 * des Ports `GitCli`. Gemischte Anfragen vollständig ablehnen, bevor restore eine Datei ändert. */
import { commitReviewed } from './commit-review'
import { stashListOf } from '../../shared/git/stashes'
import type { GitAction, VisibleAction } from '../../shared/git/git-actions'
import type { GitCli, GitRun } from '../ports/git-cli'

/** Alle Aktionen außer Fetch, Pull und Push. */
type QuietAction = Exclude<GitAction, VisibleAction>

type QuietRun = GitRun | { reason: 'cancelled' | 'uncertain' }
type Current = () => boolean
type Validate = () => Promise<boolean>

const REFUSED: GitRun = { reason: 'refused' }

/** Startet die Aktion im Ordner `repo` (Wurzel des Checkouts) und gibt Git's Antwort. */
export function runQuiet(
  cli: GitCli,
  repo: string,
  action: QuietAction,
  current: Current = () => true,
  validate: Validate = async () => true
): Promise<QuietRun> {
  switch (action.kind) {
    case 'stage':
      return cli.stage(repo, action.paths)
    case 'unstage':
      return cli.unstage(repo, action.paths)
    case 'commit':
      return commitReviewed(cli, repo, action, current, validate)
    case 'amend':
      return Promise.resolve(REFUSED)
    case 'switch':
      return cli.switchBranch(repo, action.branch)
    case 'create-branch':
      return cli.createBranch(repo, action.branch)
    case 'track':
      return cli.trackBranch(repo, action.remote, action.branch)
    case 'delete-branch':
      return cli.deleteLocalBranch(repo, action.branch, action.force === true)
    case 'discard':
      // Ein neuer Ordner am selben Pfad könnte nach der Prüfung fremde Dateien enthalten.
      if (action.untracked.length || !action.tracked.length) return Promise.resolve(REFUSED)
      return cli.restoreFiles(repo, action.tracked)
    case 'stash-push':
    case 'stash-apply':
    case 'stash-pop':
    case 'stash-drop':
    case 'abort':
    case 'continue':
      return runStashOrOperation(cli, repo, action, current, validate)
  }
}

function runStashOrOperation(
  cli: GitCli,
  repo: string,
  action: Extract<QuietAction, { kind: `stash-${string}` | 'abort' | 'continue' }>,
  current: Current,
  validate: Validate
): Promise<QuietRun> {
  switch (action.kind) {
    case 'stash-push':
      return cli.stashPush(repo, action.message)
    case 'stash-apply':
      return applyStash(cli, repo, action.index, action.hash, current, validate)
    case 'stash-pop':
    case 'stash-drop':
      // Git entfernt nach Listenplatz. Auch nach einer Kontrolle könnte sich der Platz noch verschieben.
      return Promise.resolve(REFUSED)
    case 'abort':
      return cli.abortOperation(repo, action.operation)
    case 'continue':
      return cli.continueOperation(repo, action.operation)
  }
}

/** Die Liste erkennt veraltete Auswahlen. Nach der Prüfung zählt nur noch die unveränderliche Objekt-ID. */
async function applyStash(
  cli: GitCli,
  repo: string,
  index: number,
  hash: string | undefined,
  current: Current,
  validate: Validate
): Promise<QuietRun> {
  if (!hash) return REFUSED
  const list = stashListOf(await cli.stashList(repo))
  if (!list?.some((entry) => entry.index === index && entry.hash === hash)) return REFUSED
  if (!(await validate())) return REFUSED
  if (!current()) return { reason: 'cancelled' }
  return cli.stashApply(repo, hash)
}
