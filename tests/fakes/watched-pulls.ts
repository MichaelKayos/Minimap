/** Pull Requests für die Tests des regelmäßigen Lesens (workflows/71), wie der Port sie liefert. */
import * as v from 'valibot'
import type { PullsReply, WatchedPull } from '@src/main/ports/pull-request-watch'
import { branchName, commitHash } from '@src/shared/git/checkout-ids'
import { labelName } from '@src/shared/pull-request-watch'

export const repository = 'org/demo'
export const commitOf = (char: string) => v.parse(commitHash, char.repeat(40))
export const labels = (...names: string[]) => names.map((name) => v.parse(labelName, name))

/** Ein offener Entwurf ohne Labels, Prüfungen und Reviews. */
export function pull(number: number, changes: Partial<WatchedPull> = {}): WatchedPull {
  return {
    number,
    branch: v.parse(branchName, 'feature/' + number),
    base: v.parse(branchName, 'main'),
    commit: commitOf('a'),
    draft: true,
    open: true,
    merged: false,
    fork: false,
    labels: [],
    labeledAt: new Map(),
    checks: null,
    reviews: [],
    assignees: [],
    createdAt: 0,
    ...changes
  }
}

/** Die Antwort eines Lesens mit diesen Pull Requests. */
export function pullsRead(
  pulls: WatchedPull[],
  highest = Math.max(0, ...pulls.map(({ number }) => number)),
  login: string | null = 'kim'
) {
  return { value: { repository, highest, login, pulls } } satisfies PullsReply
}
