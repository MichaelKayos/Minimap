import type { PullRequestClaimTexts } from '../de/pull-request-claims'

export const pullRequestClaims: PullRequestClaimTexts = {
  pull: (pull) => `PR ${pull}`,
  title: 'Claimed by',
  own: 'this computer',
  unknown: 'unknown computer',
  claimedBy: (machine) => `claimed by ${machine}`,
  limit: 'no free place',
  claimedByUnknown: 'claimed by an unknown computer',
  release: 'Release',
  question: (pull) => `Release PR ${pull}?`,
  foreign: (machine) => `“${machine}” may still be working on it. After that, any computer can take it.`,
  free: 'After that, any computer can take it.',
  unfinished: 'A run on this computer is not finished yet. After that, any computer can take it.',
  releaseNamed: (pull) => `Release PR ${pull}`,
  stack: 'Stack',
  others: 'On other computers',
  empty: 'Empty',
  reading: 'Reading …',
  fastlane: 'Fastlane',
  machineName: 'Name of this computer',
  renameNamed: (machine) => `Rename computer, now “${machine}”`,
  stale: 'The claim has changed',
  reasons: {
    offline: 'offline',
    'signed-out': 'not signed in',
    'rate-limit': 'rate limit reached',
    'no-repository': 'no repository',
    unavailable: 'unreachable',
    forbidden: 'no write access'
  }
}
