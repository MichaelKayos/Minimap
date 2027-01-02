/**
 * Die Ereignisse der Erweiterung Pull Requests (workflows/71, ADR 0050): aus dem Vergleich des gelesenen Stands von
 * GitHub mit dem gespeicherten. Titel, Beschreibung und Kommentare sind fremde Daten und stehen nie in der Nutzlast.
 * Ein Pull Request aus einem Fork meldet nichts.
 */
import * as v from 'valibot'
import { coreEvent, environment, forCallers, inGroup } from '../../contract/events/define'
import { branchName, commitCount, commitHash } from '../../git/checkout-ids'
import { CHECK_RESULTS, COMMENT_AUTHORS, labelName, pullRequestNumber, REVIEW_VERDICTS } from '../../pull-request-watch'

/** `commit` ist der Kopf des Pull Requests. */
const pull = { environment, number: pullRequestNumber, branch: branchName, base: branchName, commit: commitHash }

const example = {
  environment: '/projects/demo',
  number: '42',
  branch: 'feature/login',
  base: 'main',
  commit: '8e2b4d6f803f9a1c0e5b7d2a4f6c8e0b1d3a5f7c'
}

export const pullRequestEvents = inGroup(
  'code',
  forCallers([
    coreEvent(
      'pull-requests.label-added',
      'A pull request has a label it did not have before, or one that was removed and added again.',
      { ...pull, label: labelName },
      { ...example, label: 'ready-for-dev' },
      { standing: ({ labels }) => labels.map((label) => ({ label })) }
    ),
    coreEvent(
      'pull-requests.label-removed',
      'A pull request no longer has a label it had before.',
      { ...pull, label: labelName },
      { ...example, label: 'ready-for-dev' }
    ),
    coreEvent('pull-requests.opened', 'A new pull request was opened, as a draft or not.', pull, example, {
      standing: () => [{}]
    }),
    coreEvent(
      'pull-requests.commit-pushed',
      'The branch of an open pull request has a new head commit.',
      pull,
      example
    ),
    coreEvent(
      'pull-requests.ready-for-review',
      'A pull request is no longer a draft, or was opened without draft status.',
      pull,
      example,
      { standing: ({ draft }) => (draft ? [] : [{}]) }
    ),
    coreEvent(
      'pull-requests.converted-to-draft',
      'A pull request that was ready for review is a draft again.',
      pull,
      example
    ),
    coreEvent(
      'pull-requests.check-failed',
      'The first check on the head commit of a pull request failed while others are still running.',
      pull,
      example
    ),
    coreEvent(
      'pull-requests.checks-finished',
      'All checks on the head commit of a pull request finished.',
      { ...pull, result: v.picklist(CHECK_RESULTS) },
      { ...example, result: 'passed' },
      { standing: ({ checks }) => (checks && checks !== 'running' ? [{ result: checks }] : []) }
    ),
    coreEvent(
      'pull-requests.review-submitted',
      'Someone submitted a review that approves a pull request or requests changes.',
      { ...pull, verdict: v.picklist(REVIEW_VERDICTS) },
      { ...example, verdict: 'approved' }
    ),
    coreEvent(
      'pull-requests.review-requested',
      'Someone was asked to review a pull request. Several requests at once count as one.',
      pull,
      example
    ),
    coreEvent(
      'pull-requests.comment-added',
      'A pull request has a new comment, also one on its code. "author" says if they may write to the repository; ' +
        'without this filter only those who may count. An outsider never starts an autopilot.',
      { ...pull, author: v.picklist(COMMENT_AUTHORS) },
      { ...example, author: 'writer' }
    ),
    coreEvent(
      'pull-requests.conflict-changed',
      'A conflict between a pull request and its target branch has arisen or is resolved.',
      { ...pull, conflict: v.picklist(['arisen', 'resolved']) },
      { ...example, conflict: 'arisen' }
    ),
    coreEvent(
      'pull-requests.branch-pushed',
      'A branch on GitHub has new commits, with or without a pull request. "where" must name one branch.',
      {
        environment,
        branch: branchName,
        change: v.picklist(['pushed', 'rewritten', 'deleted']),
        from: v.optional(commitHash),
        to: v.optional(commitHash),
        commits: v.optional(commitCount)
      },
      {
        environment: '/projects/demo',
        branch: 'main',
        change: 'pushed',
        from: '3f9a1c0e5b7d2a4f6c8e0b1d3a5f7c9e2b4d6f80',
        to: '8e2b4d6f803f9a1c0e5b7d2a4f6c8e0b1d3a5f7c',
        commits: '3'
      }
    ),
    coreEvent('pull-requests.merged', 'A pull request was merged.', pull, example, { merged: true }),
    coreEvent('pull-requests.closed', 'A pull request was closed without being merged.', pull, example)
  ])
)
