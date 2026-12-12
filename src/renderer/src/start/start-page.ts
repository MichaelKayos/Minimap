/**
 * Die Entscheidungen der Startseite, ohne Vue: welche Karten sie zeigt, wie
 * viele Ordner dich brauchen und wohin die Pfeiltasten den Fokus tragen.
 * `StartPage.vue` stellt nur dar.
 */
import type { ReadableError } from '../errors/readable-error'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SessionOverview, SessionOverviews } from '../../../shared/session'

/** So lange gilt „Rückgängig“ nach dem Entfernen eines Eintrags (U19). */
export const UNDO_MS = 8000

/** Öffnen, Entfernen oder Rückgängig scheiterte: ein Hinweis über der Liste, die Karten bleiben. */
export interface ActionFailure {
  action: 'openFailed' | 'forgetFailed' | 'restoreFailed'
  error: ReadableError
}

interface StartCard {
  environment: RecentEnvironment
  /** Die Übersicht der Sessions, soweit es schon eine gibt. */
  overview: SessionOverview | undefined
}

/** Jede Umgebung mit ihrer Übersicht; ohne Liste (noch nicht geladen) gibt es keine Karten. */
export function startCards(
  environments: RecentEnvironment[] | undefined,
  overviews: SessionOverviews
): StartCard[] | undefined {
  return environments?.map((environment) => ({ environment, overview: overviews[environment.path] }))
}

/** Wie viele Ordner eine Session haben, die dich braucht; ein fehlender Ordner zählt nicht. */
export function needYouCount(cards: StartCard[] | undefined): number {
  return (
    cards?.filter(({ environment, overview }) => !environment.missing && overview?.status === 'needs-you').length ?? 0
  )
}

/** Die Liste ist geladen und leer. */
export const noEnvironments = (environments: RecentEnvironment[] | undefined): boolean => environments?.length === 0

/** Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden. */
export const overviewFailed = (unavailable: boolean, cards: StartCard[] | undefined): boolean =>
  unavailable && !!cards?.length

/** Die Tasten, mit denen man durch die Liste geht. */
const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End'])

/**
 * Pfeil hoch und runter, Pos1 und Ende gehen durch die Liste und bleiben an
 * ihren Enden stehen. Gibt den neuen Index zurück, oder nichts, wenn die Taste
 * nicht dazugehört oder der Fokus nicht auf einem Eintrag liegt (`index < 0`).
 */
export function nextEntryIndex(key: string, index: number, count: number): number | undefined {
  if (index < 0 || !MOVES.has(key)) return undefined
  const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: count - 1 }[key as 'ArrowDown']
  return Math.max(0, Math.min(next, count - 1))
}

/** Nach dem Entfernen bekommt der Eintrag an derselben Stelle den Fokus, beim letzten der davor. */
export const indexAfterForget = (index: number, count: number): number => Math.min(index, count - 1)

/** `aria-keyshortcuts` kennt „Meta“ und „Control“ statt „Cmd“ und „Ctrl“. */
export const ariaShortcut = (command: string): string => command.replace('Cmd', 'Meta').replace('Ctrl', 'Control')
