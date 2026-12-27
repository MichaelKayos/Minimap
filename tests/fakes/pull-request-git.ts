/** Was `PullRequestGit` nur bei GitHub kann, für Tests, die es nicht brauchen: Es antwortet nicht. */
import type { PullRequestGit } from '@src/main/ports/pull-request-git'

export const githubOnly = {
  watched: async () => ({ reason: 'unavailable' }),
  claims: async () => ({ reason: 'unavailable' }),
  fastlane: async () => ({ reason: 'unavailable' })
} satisfies Partial<PullRequestGit>
