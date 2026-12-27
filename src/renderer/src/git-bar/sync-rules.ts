/**
 * Reine Regeln und Beschriftungen für Fetch, Pull und Push in der Git-Leiste
 * (git-integration/08, I4–I8, I14, I17, I22): wann ein Knopf aktiv ist, wie
 * der Stand des letzten Fetch heißt, welches Remote bei `push -u` gilt und wie
 * laufende Befehle und Session-Rückfragen betitelt sind.
 */
import type { CheckoutStatus } from '../../../shared/git/checkout-status'
import { isVisibleAction, type GitAction, type PullMode, type VisibleAction } from '../../../shared/git/git-actions'
import type { FolderSession } from '../../../shared/git/main-folder-sessions'
import type { WorkingState } from '../../../shared/git/working-changes'
import { m } from '../composables/use-i18n'
import { formatWhen } from '../util/format'

/** Fetch läuft im geöffneten Repo, solange keine andere Git-Aktion läuft. */
export function canFetch(state: WorkingState | undefined, busy: boolean): boolean {
  return state !== undefined && !busy
}

/** Pull braucht einen Branch mit Upstream und keine laufende Aktion. */
export function canPull(state: WorkingState | undefined, busy: boolean): boolean {
  return state !== undefined && state.branch !== null && state.upstream !== null && !busy
}

/**
 * Push braucht einen Branch und keine laufende Aktion. Ohne Upstream ist der
 * erste Push (`push -u`, I14) erlaubt, sobald mindestens ein Commit da ist; mit
 * Upstream nur, wenn Commits voraus sind.
 */
export function canPush(
  state: WorkingState | undefined,
  checkout: CheckoutStatus | null | undefined,
  busy: boolean
): boolean {
  if (!state || state.branch === null || busy) return false
  if (state.upstream === null) return state.head !== null
  const to = state.review?.push
  if (to && to.remote + '/' + to.target !== state.upstream) return state.head !== null
  return (checkout?.ahead ?? 0) > 0
}

/** „Stand: vor 2 Std.“ / „Stand: gerade eben“ / „Stand: nie geholt“ (I7). */
export function formatFetchedStand(fetchedAt: number | null, now = Date.now()): string {
  const texts = m().gitSync
  if (fetchedAt === null) return texts.fetchedStand(texts.neverFetched)
  if (now - fetchedAt < 60_000) return texts.fetchedStand(texts.justNow)
  return texts.fetchedStand(formatWhen(fetchedAt, now))
}

/** Ziel-Remote für den ersten Push ohne Upstream (I14): ein Remote direkt, sonst Wahl mit `origin` bevorzugt. */
type RemoteChoice = { kind: 'direct'; remote: string } | { kind: 'pick'; remotes: string[]; preferred: string }

export function remoteChoice(remotes: readonly string[]): RemoteChoice {
  if (remotes.length === 0) return { kind: 'direct', remote: 'origin' }
  if (remotes.length === 1) return { kind: 'direct', remote: remotes[0]! }
  const preferred = remotes.includes('origin') ? 'origin' : remotes[0]!
  return { kind: 'pick', remotes: [...remotes], preferred }
}

const PULL_COMMANDS: Readonly<Record<PullMode, string>> = {
  'ff-only': 'git pull --ff-only',
  merge: 'git pull --no-rebase --no-edit',
  rebase: 'git pull --rebase'
}

/** Der kurze Titel einer sichtbaren Aktion (Fetch, Pull, Push) für die Zeile unter dem Kopf. */
export function actionTitle(action: VisibleAction): string {
  const texts = m().gitSync
  if (action.kind === 'fetch') return texts.fetch
  if (action.kind === 'pull') return texts.pull
  return texts.push
}

/** Lesbarer Git-Befehl für die Zeile unter dem Kopf (I17). */
export function actionCommandText(action: VisibleAction): string {
  switch (action.kind) {
    case 'fetch':
      return 'git fetch'
    case 'pull':
      return PULL_COMMANDS[action.mode]
    case 'push':
      return 'git push'
    case 'push-upstream':
      return `git push -u ${action.remote} ${action.branch}`
    case 'force-push':
      return 'git push --force-with-lease'
    case 'publish-tag':
      return 'git push ' + action.remote + ' refs/tags/' + action.name
    case 'delete-remote-branch':
      return `git push ${action.remote} --delete ${action.branch}`
  }
}

/** Text der Rückfrage, wenn Sessions im Hauptordner arbeiten (I4). */
export function sessionGuardBody(sessions: readonly FolderSession[]): string {
  const heading = m().gitActions.sessionsWorking(sessions.length)
  const names = sessions.map((session) => `• ${session.title?.trim() || m().gitStashes.unnamedSession}`).join('\n')
  return `${heading}:\n${names}`
}

export function runLabel(action: GitAction) {
  if (isVisibleAction(action)) return { title: actionTitle(action), command: actionCommandText(action) }
  const words = m().gitCommit
  if (action.kind === 'amend') return { title: words.steps.amend, command: 'git commit --amend' }
  if (action.kind === 'commit' && action.manual)
    return { title: action.publish ? words.menu.commitPush : words.menu.commit, command: 'git commit' }
}

export function pushCaption(state: WorkingState, ahead: number) {
  const words = m().gitSync
  const to = state.review?.push
  if (to?.choices) return words.chooseTarget
  if (to && to.remote + '/' + to.target !== state.upstream) return words.push + ' · ' + to.remote + '/' + to.target
  return state.upstream === null ? words.pushUpstream : words.pushCount(ahead)
}
export function pickerWords(target?: boolean) {
  return target ? m().gitSync.targetPicker : m().gitSync.remotePicker
}
