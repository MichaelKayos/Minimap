/**
 * Die Ereignisse der Erweiterung Pull Requests (workflows/71, ADR 0050): aus dem Vergleich des gelesenen Stands von
 * GitHub mit dem gespeicherten. Titel, Beschreibung und Kommentare sind fremde Daten und stehen nie in der Nutzlast.
 * Ein Pull Request aus einem Fork meldet nichts.
 */
import * as v from 'valibot'
import { coreEvent, environment } from '../../contract/events/define'
import { branchName, commitHash } from '../../git/checkout-ids'
import { CHECK_RESULTS, labelName, pullRequestNumber, REVIEW_VERDICTS } from '../../pull-request-watch'

/** `commit` ist der Kopf des Pull Requests. */
const pull = { environment, number: pullRequestNumber, branch: branchName, base: branchName, commit: commitHash }

const example = {
  environment: '/projects/demo',
  number: '42',
  branch: 'feature/login',
  base: 'main',
  commit: '8e2b4d6f803f9a1c0e5b7d2a4f6c8e0b1d3a5f7c'
}

export const pullRequestEvents = [
  coreEvent(
    'pull-requests.label-added',
    'A pull request has a label it did not have before, or one that was removed and added again.',
    { ...pull, label: labelName },
    { ...example, label: 'ready-for-dev' },
    { standing: ({ labels }) => labels.map((label) => ({ label })) }
  ),
  coreEvent('pull-requests.opened', 'A new pull request was opened, as a draft or not.', pull, example, {
    standing: () => [{}]
  }),
  coreEvent(
    'pull-requests.ready-for-review',
    'A pull request is no longer a draft, or was opened without draft status.',
    pull,
    example,
    { standing: ({ draft }) => (draft ? [] : [{}]) }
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
  coreEvent('pull-requests.merged', 'A pull request was merged.', pull, example, { merged: true })
]
