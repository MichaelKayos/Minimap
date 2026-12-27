import { pullRequestClaims as de } from './de/pull-request-claims'
import { pullRequestClaims as en } from './en/pull-request-claims'

export type { PullRequestClaimTexts } from './de/pull-request-claims'

/** Nicht in `./index.ts`: Die Texte laden erst mit den Pull Requests oder den Workflows, nicht mit dem Einstieg. */
export const pullRequestClaimTexts = { de, en }
