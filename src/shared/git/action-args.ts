/**
 * Die Argumente der schreibenden Git-Befehle aus ADR 0022, je Befehl ein Name
 * (git-integration/04). Hier, nicht im Adapter, damit der Port `GitCli` und das
 * sichtbare Terminal (Fetch, Pull, Push, I6) dieselbe geprüfte Liste nehmen.
 * `undefined`: Der Befehl startet nicht, weil ein Name als Option oder ein Pfad
 * als Muster gelten könnte (`isSafeRefName`, `isSafeRepoPath`) oder nichts zu
 * tun ist. Reine Funktionen; Fälle in `fixtures/git/action-args.json`.
 */
import type { OpenOperation, PullMode, VisibleAction } from './git-actions'
import { isFullHash } from './history'
import { isSafeRefName } from './ref-name'
import { isSafeRepoPath } from './repo-path'

/** Pfade gelten wörtlich, nie als Muster (`*`, `:(glob)`): Es trifft nur genau die genannten Dateien. */
const LITERAL = '--literal-pathspecs'

/** Kein Editor startet: Fortsetzen nimmt die vorbereitete Nachricht (Einstellung nur für diesen Aufruf, ADR 0022). */
const NO_EDITOR = ['-c', 'core.editor=true'] as const

/** Höchstens so viele Pfade in einem Aufruf; unter Windows ist die Befehlszeile begrenzt. */
export const MAX_ACTION_PATHS = 500

/** Höchstens so viele Zeichen in einer Commit- oder Stash-Nachricht. */
export const MAX_MESSAGE_CHARS = 10_000

type Args = string[] | undefined

/** Mindestens ein Pfad, jeder sicher, nach `--` und wörtlich. */
function withPaths(head: readonly string[], paths: readonly string[]): Args {
  const ok = paths.length > 0 && paths.length <= MAX_ACTION_PATHS && paths.every(isSafeRepoPath)
  return ok ? [LITERAL, ...head, '--', ...paths] : undefined
}

function withRefs(refs: readonly string[], args: () => string[]): Args {
  return refs.every(isSafeRefName) ? args() : undefined
}

/** Wie `withRefs`; dazu kein führendes `+`, das in einer Refspec von `push` ein Force Push wäre. */
function withPushRefs(refs: readonly string[], args: () => string[]): Args {
  return refs.some((ref) => ref.startsWith('+')) ? undefined : withRefs(refs, args)
}

/** Eine Nachricht mit Text; ein NUL-Zeichen bräche die Befehlszeile. */
function withMessage(message: string, args: (message: string) => string[]): Args {
  const ok = message.trim() !== '' && message.length <= MAX_MESSAGE_CHARS && !message.includes('\0')
  return ok ? args(message) : undefined
}

/** Die Befehle ohne Terminal, je Name des Ports `GitCli`. */
export const writeArgs = {
  /** `add -- <dateien>`; merkt auch eine Konfliktdatei als gelöst vor (I23). */
  stage: (paths: readonly string[]) => withPaths(['add'], paths),
  unstage: (paths: readonly string[]) => withPaths(['restore', '--staged'], paths),
  /** `--no-guess`: Ohne lokalen Branch legte `switch` sonst still einen mit Upstream an (nur I14, I25 dürfen das). */
  switchBranch: (branch: string) => withRefs([branch], () => ['switch', '--no-guess', branch]),
  /** `--no-track`: Upstream nur über `push -u` und `--track` (I14, I25). */
  createBranch: (branch: string) => withRefs([branch], () => ['switch', '--no-track', '-c', branch]),
  trackBranch: (remote: string, branch: string) =>
    withRefs([remote, branch], () => ['switch', '--track', `${remote}/${branch}`]),
  deleteLocalBranch: (branch: string, force: boolean) =>
    withRefs([branch], () => ['branch', force ? '-D' : '-d', '--', branch]),
  restoreFiles: (paths: readonly string[]) => withPaths(['restore'], paths),
  stashPush: (message?: string) =>
    message === undefined
      ? ['stash', 'push', '-u']
      : withMessage(message, (text) => ['stash', 'push', '-u', '-m', text]),
  stashDrop: (index: number) =>
    Number.isSafeInteger(index) && index >= 0
      ? ['--no-replace-objects', 'stash', 'drop', 'stash@{' + index + '}']
      : undefined,
  stashApply: (hash: string) =>
    typeof hash === 'string' && isFullHash(hash) ? ['--no-replace-objects', 'stash', 'apply', hash] : undefined,
  abortOperation: (operation: OpenOperation) => [operation, '--abort'],
  continueOperation: (operation: OpenOperation) => [...NO_EDITOR, operation, '--continue']
} satisfies Record<string, (...args: never[]) => Args>

/** Ein Pull nur mit dem Upstream des aktuellen Branches (I8); Merge ohne Editor für die Nachricht. */
const PULL: Readonly<Record<PullMode, readonly string[]>> = {
  'ff-only': ['pull', '--ff-only'],
  merge: ['pull', '--no-rebase', '--no-edit'],
  rebase: ['pull', '--rebase']
}

/**
 * Fetch, Pull und Push, sichtbar in node-pty (I6). `push` immer mit
 * `--porcelain`: Dessen Zeilen sind nicht übersetzt; `pushRejected` liest daraus „abgewiesen“.
 */
export function visibleArgs(action: VisibleAction, upstream?: { remote: string; branch: string }): Args {
  switch (action.kind) {
    case 'fetch':
      return fetchArgs(action.source)
    case 'pull':
      return [...PULL[action.mode]]
    case 'push':
    case 'push-upstream': {
      const target = action.kind === 'push-upstream' ? action : upstream
      if (!target) return undefined
      const { remote, branch } = target
      const ref = 'refs/heads/' + branch
      // Ein leeres Quellfeld würde löschen. Ohne explizite Refspec könnte Git
      // weitere Aufträge bis hin zu Löschungen aus remote.*.push übernehmen.
      const options = action.kind === 'push-upstream' ? ['-u'] : []
      return withPushRefs([remote, branch], () => ['push', '--porcelain', ...options, remote, ref + ':' + ref])
    }
    case 'force-push':
      // Der alte Auftrag enthält weder das bestätigte Ziel noch dessen erwarteten Stand.
      return undefined
    case 'publish-tag':
    case 'delete-remote-branch':
      // Der lokale Stand belegt weder das aktuelle Remote-Ziel noch dessen Standardbranch.
      return undefined
  }
}

function fetchArgs(source: Extract<VisibleAction, { kind: 'fetch' }>['source']): Args {
  if (!source) return ['fetch']
  if (!isSafeRefName(source.remote) || source.remote.startsWith('+')) return undefined
  return ['fetch', ...(source.unshallow ? ['--unshallow'] : []), '--', source.remote]
}
