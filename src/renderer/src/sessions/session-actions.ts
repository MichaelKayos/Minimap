import { runsInBackground, type Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'
/**
 * Ob „Beenden“ geht. `blocked` sagt, warum nicht, obwohl die Session läuft.
 * `undefined`: Sie ist beendet oder ihr Ort unbekannt.
 */
export function stopOption(session: Session): { blocked?: string } | undefined {
  if (session.kind === 'native') return undefined
  if (runsInBackground(session.location)) return {}
  if (session.location !== 'terminal') return undefined
  // Aus diesen Programmen lässt sich nichts übernehmen.
  const { hostApp } = session
  const words = m().environment.stop
  return { blocked: hostApp ? words.blockedByHostApp(hostApp) : words.takeOverFirst }
}

/**
 * Warum „Beenden“ gesperrt ist, oder `undefined`: der Grund aus `stopOption`,
 * sonst „wird beendet“, solange eine Rückfrage oder das Beenden läuft.
 */
export function stopBlockReason(
  option: { blocked?: string } | undefined,
  stopPending: boolean,
  stopping: string
): string | undefined {
  return option?.blocked ?? (stopPending ? stopping : undefined)
}

/**
 * „Fortsetzen“ steht bei einer Session, die nirgends läuft, und während des
 * Fortsetzens; nie bei einer aus einem entfernten Worktree (worktree-management/11):
 * Die ist nur lesbar.
 */
export function resumeView(
  session: Pick<Session, 'id' | 'location' | 'worktreeRemoved'> | undefined,
  resuming: ReadonlySet<string>
): { shown: boolean; resuming: boolean } {
  const busy = !!session && resuming.has(session.id)
  return {
    shown: !!session && (busy || (session.location === 'nowhere' && !session.worktreeRemoved)),
    resuming: busy
  }
}

/** Was eine Liste (Beendet, Archiv) zeigt: Fehler, Laden, leer oder Einträge. */
type ListState = 'failed' | 'loading' | 'empty' | 'items'

export function listState(failed: boolean, items: readonly unknown[] | undefined): ListState {
  if (failed) return 'failed'
  if (!items) return 'loading'
  return items.length ? 'items' : 'empty'
}

/** Ob „Umbenennen“ im Dialog gehen kann: Session da, nichts läuft, kein Grund dagegen, Name nicht leer. */
export function canRename(state: {
  found: boolean
  pending: boolean
  blocked: string | undefined
  cleanName: string
}): boolean {
  return state.found && !state.pending && !state.blocked && !!state.cleanName
}
