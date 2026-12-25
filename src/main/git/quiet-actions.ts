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

type Recovery = Extract<QuietAction, { kind: `stash-${string}` | 'abort' | 'continue' }>
function recovery(action: QuietAction): action is Recovery {
  return action.kind.startsWith('stash-') || action.kind === 'abort' || action.kind === 'continue'
}
/** Startet die Aktion im Ordner des Checkouts und gibt die Antwort von Git zurück. */
export function runQuiet(
  cli: GitCli,
  repo: string,
  action: QuietAction,
  current: Current = () => true,
  validate: Validate = async () => true
): Promise<QuietRun> {
  if (recovery(action)) return runStashOrOperation(cli, repo, action, current, validate)
  switch (action.kind) {
    case 'interactive-rebase':
      return cli.interactiveRebase(repo, action.edit)
    case 'resolve-file':
      return Promise.resolve(REFUSED)
    case 'partial-index':
      return applySelection(cli, repo, action.selection)
    case 'revision':
      return cli.editRevision(repo, action.edit)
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
      return discardTracked(cli, repo, action)
  }
}
function discardTracked(cli: GitCli, repo: string, action: Extract<GitAction, { kind: 'discard' }>) {
  // Ein neuer Ordner am selben Pfad könnte nach der Prüfung fremde Dateien enthalten.
  if (action.untracked.length || !action.tracked.length) return Promise.resolve(REFUSED)
  return cli.restoreFiles(repo, action.tracked)
}
async function applySelection(
  cli: GitCli,
  repo: string,
  selection: Extract<GitAction, { kind: 'partial-index' }>['selection']
) {
  const diff = await cli.workingPatch(repo, selection.staged, [selection.path])
  if ('reason' in diff || diff.exitCode !== 0 || diff.stdout !== selection.source) return REFUSED
  return cli.applySelection(repo, { ...selection, source: diff.stdout })
}

function runStashOrOperation(
  cli: GitCli,
  repo: string,
  action: Recovery,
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
