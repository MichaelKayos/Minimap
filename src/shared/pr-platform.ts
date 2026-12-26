/**
 * Die Plattform eines Pull Requests (ADR 0058): wo er außer in Minimap noch liegt. PR-Dienst und Oberfläche kennen nur
 * dieses Modell; was GitHub und Azure DevOps unterscheidet, bleibt im Adapter der Plattform.
 */
import * as v from 'valibot'

export const reviewSignals = v.object({
  ci: v.picklist(['failed', 'pending', 'passed', 'unknown']),
  requested: v.boolean(),
  changesRequested: v.boolean(),
  unresolved: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  partial: v.boolean()
})
export const prPlatformSchema = v.object({
  kind: v.picklist(['github', 'azure-devops']),
  signals: v.exactOptional(reviewSignals),
  number: v.number(),
  url: v.string(),
  draft: v.boolean(),
  head: v.string(),
  labels: v.array(v.string()),
  author: v.string(),
  /** Ob das angemeldete Konto ihn angelegt hat; ohne Angabe entscheidet der Name in `author`. */
  own: v.exactOptional(v.boolean()),
  repository: v.string(),
  /** Sein Branch liegt in einem anderen Repository. */
  fork: v.exactOptional(v.literal(true))
})
export type PrPlatform = v.InferOutput<typeof prPlatformSchema>
type OnPlatform = { platform: PrPlatform | null }

/** Nummer, wie die Plattform sie schreibt: `#12` bei GitHub, `!12` bei Azure DevOps. Auch Blocker nutzen diese Form. */
export function prReference({ kind, number }: Pick<PrPlatform, 'kind' | 'number'>) {
  return (kind === 'github' ? '#' : '!') + number
}

/** Nur für das, was es allein bei GitHub gibt (Actions, Kontrollzentrum, Datensatz). */
export function githubOf({ platform }: OnPlatform) {
  return platform?.kind === 'github' ? platform : undefined
}

/** Beide Plattformen unterscheiden bei Namen von Repositorys keine Groß- und Kleinschreibung. */
export const sameRepository = (one: { repository: string }, other: { repository: string }): boolean =>
  one.repository.toLowerCase() === other.repository.toLowerCase()

type PrAddress = Pick<PrPlatform, 'repository' | 'number'>
/** Derselbe PR auf einer Plattform; welche es ist, vergleicht der Aufrufer. */
export const samePullRequest = (one: PrAddress, other: PrAddress): boolean =>
  one.number === other.number && sameRepository(one, other)
