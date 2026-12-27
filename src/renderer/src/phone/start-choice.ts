/** Die Auswahl für eine neue Session: was davon im Angebot des Rechners steht, sonst dessen Vorgabe. */
import type { RemoteText } from '../../../shared/i18n/remote'
import type { RemoteOffer, RemoteProvider, RemoteStart } from '../../../shared/remote'
import type { StartProblem } from './api/starts'

export type StartChoice = Pick<RemoteStart, 'provider' | 'model' | 'effort' | 'profile'> & {
  /** Den Worktree eines Pull Requests wählt man nicht: Dort beginnt das Formular. */
  folder: Extract<RemoteStart['folder'], string>
}

/**
 * Womit das Formular beginnt: bei einer Fortsetzung mit dem Anbieter der Vorlage und getrennt von ihr. Das Handy zeigt
 * nur lebende Sessions, und auch eine freie belegt ihren Ordner.
 */
export const startingWith = (source: { provider: string } | undefined): Partial<StartChoice> =>
  source ? { provider: source.provider, folder: 'worktree' } : {}

/**
 * Der gewählte Anbieter, solange er bereit ist, sonst der erste bereite. `bound`: ohne Ausweichen, damit ein Verlauf
 * nicht ungefragt an einen anderen Anbieter geht.
 */
function providerFor(
  { providers }: RemoteOffer,
  wanted: string | undefined,
  bound: boolean
): RemoteProvider | undefined {
  const ready = providers.filter(({ state }) => state === 'ready')
  return ready.find(({ id }) => id === wanted) ?? (bound ? undefined : ready[0])
}

/** Behält, was noch geht. Ohne bereiten Anbieter, mit `bound` ohne den gewählten, steht keine Wahl fest. */
export function chosen(offer: RemoteOffer, wanted: Partial<StartChoice> = {}, bound = false): StartChoice | undefined {
  const provider = providerFor(offer, wanted.provider, bound)
  const model = provider?.models.find(({ id }) => id === wanted.model) ?? provider?.models[0]
  const profile = provider?.profiles.find((item) => item === (wanted.profile ?? 'approval')) ?? provider?.profiles[0]
  if (!provider || !model || !profile) return undefined
  // Ein Aufwand gehört zu seinem Modell: Nur beim selben Modell bleibt auch „Anbieterstandard“ gewählt.
  const same = provider.id === wanted.provider && model.id === wanted.model
  const kept = same && wanted.effort !== undefined && (wanted.effort === null || model.efforts.includes(wanted.effort))
  return {
    provider: provider.id,
    model: model.id,
    effort: kept ? wanted.effort! : model.defaultEffort,
    profile,
    folder: offer.worktree && wanted.folder === 'worktree' ? 'worktree' : 'main'
  }
}

/** Der Grund als Satz, mit dem Worktree, der dabei entstand und bleibt. */
export function startProblemText({ reason, worktree }: StartProblem, words: RemoteText): string {
  const why = words.startProblem[reason]
  return worktree === undefined ? why : `${why} ${words.worktreeKept(worktree)}`
}
