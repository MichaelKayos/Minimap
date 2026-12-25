import { pushFacts, pushPlan, publicationFailure } from '../../shared/git/panel-policy'
import type { GitCli } from '../ports/git-cli'
import type { CommitReview } from '../../shared/git/working-changes'
import { createHash } from 'node:crypto'
import { messages } from '../../shared/i18n/current'
import { lastOutputLine, pushRejected } from '../../shared/git/action-outcome'
import type { GitActionOutcome } from '../../shared/git/git-actions'
import { isFullHash } from '../../shared/git/history'
import { isSafeRefName } from '../../shared/git/ref-name'
import { configuredRemoteNames } from '../../shared/git/remotes'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { failure, output, readHead, type PanelRun } from './panel-run'

type PushReader = Pick<GitCli, 'pushUrls' | 'pushConfig' | 'pushTargets'>
interface Destination {
  /** Beim Teil-Push bleibt der ausgecheckte Stand getrennt von der übertragenen Spitze. */
  checkoutHead?: string
  branch: string
  remote: string
  target: string
  endpoint: string
  firstStamp?: string
  first: boolean
  choices?: string[]
}

const safe = (name: string) => isSafeRefName(name) && !name.startsWith('+')
const prefix = 'refs/heads/'

/** Der wirksame Push-Endpunkt bleibt im Hauptprozess. Keine URLs in Dialogen oder im Vertrag. */
async function endpoint(cli: PushReader, repo: string, remote: string, write = true) {
  const url = output(await cli.pushUrls(repo, remote, write))?.replace(/\r?\n$/, '')
  if (!url || /[\r\n\0]/.test(url)) return
  return createHash('sha256').update(url).digest('hex')
}

async function configuration(cli: Pick<GitCli, 'pushConfig'>, repo: string, remote?: string) {
  const result = await cli.pushConfig(repo, remote)
  if (!('reason' in result) && result.exitCode === 1 && !result.stdout && !result.stderr) return []
  return output(result)?.split('\0').filter(Boolean)
}

async function configured(cli: PushReader, repo: string, branch: string) {
  const refs = output(await cli.pushTargets(repo))
  const facts = pushFacts(refs ?? '', branch)
  if (!facts) return
  const [mode, specs] = await Promise.all([configuration(cli, repo), configuration(cli, repo, facts.remote)])
  if (!mode || !specs) return
  return pushPlan(facts, (mode[0] ?? 'simple').toLowerCase(), specs)
}

export async function firstPublication(cli: Pick<GitCli, 'pushRemotes' | 'pushConfig'>, repo: string, branch: string) {
  const text = output(await cli.pushRemotes(repo))
  if (text === undefined) return
  const mode = await configuration(cli, repo)
  if (!mode) return
  const names = configuredRemoteNames(text)
  const firstTargets = []
  for (const remote of names) {
    const specs = await configuration(cli, repo, remote)
    if (!specs) return
    const plan = pushPlan({ branch, remote, upstream: undefined, tracked: undefined }, 'current', specs)
    const targets = plan?.choices ?? (plan ? [plan.target] : [])
    firstTargets.push({ remote, targets })
  }
  const remotesStamp = createHash('sha256')
    .update(JSON.stringify([text, mode, firstTargets]))
    .digest('hex')
  return { remotesStamp, firstTargets, ...(mode[0]?.toLowerCase() === 'nothing' && { chooseRemote: true as const }) }
}

export async function displayedPush(cli: PushReader, repo: string, branch: string) {
  const pair = await configured(cli, repo, branch)
  if (!pair || !safe(pair.remote) || (!pair.choices && !safe(pair.target))) return
  const id = await endpoint(cli, repo, pair.remote)
  if (id) return { ...pair, endpoint: id }
}

export async function intended(run: PanelRun, review: CommitReview, first?: string) {
  if (first !== undefined) {
    const to = await destination(run, review.branch, first, review.firstTarget)
    if (to && to.firstStamp === review.remotesStamp) return to
    return
  }
  const to = await destination(run, review.branch, undefined, review.push?.target)
  if (!to) return
  const shown = review.push
  if (
    shown &&
    shown.remote === to.remote &&
    shown.target === to.target &&
    shown.endpoint === to.endpoint &&
    JSON.stringify(shown.choices) === JSON.stringify(to.choices)
  )
    return to
}

async function firstDestination(
  run: PanelRun,
  branch: string,
  remote: string,
  selected?: string
): Promise<Destination | undefined> {
  if (!safe(remote)) return
  const first = await firstPublication(run.cli, run.target.root, branch)
  if (!first) return
  const options = first.firstTargets.find((row) => row.remote === remote)?.targets
  const target = selected ?? branch
  if (!options?.includes(target) || (!selected && options.length !== 1)) return
  const id = await endpoint(run.cli, run.target.root, remote)
  if (id) return { branch, remote, target, endpoint: id, first: true, firstStamp: first.remotesStamp }
}

async function destination(
  run: PanelRun,
  branch: string,
  firstRemote?: string,
  selected?: string
): Promise<Destination | undefined> {
  if (!safe(branch)) return
  if (firstRemote !== undefined) return firstDestination(run, branch, firstRemote, selected)
  const plan = await displayedPush(run.cli, run.target.root, branch)
  if (!plan) return
  const target = plan.choices ? selected : plan.target
  if (!target || (plan.choices && !plan.choices.includes(target))) return
  return {
    branch,
    remote: plan.remote,
    target,
    endpoint: plan.endpoint,
    first: false,
    ...(plan.choices && { choices: plan.choices })
  }
}

async function unchanged(run: PanelRun, to: Destination, head: string) {
  if (!run.current()) return false
  const now = await destination(run, to.branch, to.first ? to.remote : undefined, to.target)
  if (
    now?.endpoint !== to.endpoint ||
    now.remote !== to.remote ||
    now.target !== to.target ||
    now.firstStamp !== to.firstStamp ||
    JSON.stringify(now.choices) !== JSON.stringify(to.choices)
  )
    return false
  const raw = output(await run.cli.status(run.target.root))
  if (to.first && raw?.split('\0').some((line) => line.startsWith('# branch.upstream '))) return false
  const local = readHead(raw)
  return local?.branch === to.branch && local.head === (to.checkoutHead ?? head) && run.current()
}

/** Die Spitze nach Ablehnung ausdrücklich lesen. Ein abweichendes Fetch-Ziel
 * liefert keine belastbare Freigabe. Kein Fetch im Hintergrund. */
async function retryWithLease(run: PanelRun, to: Destination, head: string): Promise<GitActionOutcome> {
  const ref = prefix + to.target
  if ((await endpoint(run.cli, run.target.root, to.remote, false)) !== to.endpoint) return failure('rejected')
  const observed = await run.launch(['ls-remote', '--refs', '--exit-code', to.remote, ref], () =>
    unchanged(run, to, head)
  )
  if ('reason' in observed || observed.exitCode !== 0) return failure('rejected')
  const matches = stripVTControlCharacters(observed.output)
    .split(/[\r\n]+/)
    .filter((line) => line.endsWith('\t' + ref))
  const expected = matches[0]?.split('\t')[0]
  if (matches.length !== 1 || !expected || !isFullHash(expected) || !run.current()) return failure('rejected')
  const text = messages().gitSync.force
  const confirmed = await run.confirm({
    title: text.title,
    body: text.body(to.remote + '/' + to.target, head, expected),
    action: text.action
  })
  if (!confirmed || !run.current()) return failure('rejected')
  return send(run, to, head, expected)
}

async function send(run: PanelRun, to: Destination, head: string, lease?: string): Promise<GitActionOutcome> {
  const ref = prefix + to.target
  const args = ['push', '--porcelain', '--no-follow-tags', '--recurse-submodules=no']
  if (lease) args.push('--force-with-lease=' + ref + ':' + lease)
  args.push(to.remote, head + ':' + ref)
  const end = await run.launch(args, () => unchanged(run, to, head), { publishing: !!lease })
  if ('reason' in end) return failure(publicationFailure(end.reason))
  if (!end.exitCode) return { ok: true }
  if (!pushRejected(end.output)) return failure('failed', lastOutputLine(end.output))
  if (lease || to.checkoutHead || !run.current()) return failure('rejected')
  const retry = await retryWithLease(run, to, head)
  return !retry.ok && retry.reason === 'rejected' ? failure('rejected', lastOutputLine(end.output)) : retry
}

async function relevantReviews(run: PanelRun, head: string) {
  const selected: string[] = []
  for (const commit of run.pendingReview.get(run.target.repository) ?? []) {
    if (commit === head) {
      selected.push(commit)
      continue
    }
    const result = await run.cli.containsCommit(run.target.root, commit, head)
    if ('reason' in result || ![0, 1].includes(result.exitCode)) return
    if (!result.exitCode) selected.push(commit)
  }
  return selected
}

export async function publishThrough(
  run: PanelRun,
  to: Destination,
  head: string,
  through: string
): Promise<GitActionOutcome> {
  if (to.first || !isFullHash(through) || !isFullHash(head)) return failure('refused')
  const ancestor = await run.cli.containsCommit(run.target.root, through, head)
  if ('reason' in ancestor || ancestor.exitCode !== 0 || !(await unchanged(run, to, head))) return failure('refused')
  const words = messages().gitSync.through
  if (
    !(await run.confirm({
      title: words.title,
      action: words.action,
      body: words.body(through, to.remote + '/' + to.target)
    }))
  )
    return failure('cancelled')
  return publishCommit(run, { ...to, checkoutHead: head }, through)
}

export async function publishCommit(run: PanelRun, to: Destination, head: string): Promise<GitActionOutcome> {
  if (!isFullHash(head)) return failure('refused')
  const pending = await relevantReviews(run, head)
  if (!pending) return failure('refused')
  for (const commit of pending) {
    const text = messages().gitSync.changed
    if (
      !run.current() ||
      !(await run.confirm({
        title: text.title,
        body: text.body(commit, to.remote + '/' + to.target),
        action: text.action
      }))
    )
      return failure('cancelled')
  }
  const result = await send(run, to, head)
  if (result.ok) for (const commit of pending) run.pendingReview.get(run.target.repository)?.delete(commit)
  if (!result.ok || !to.first) return result
  return setTracking(run, to, head)
}

async function setTracking(run: PanelRun, to: Destination, head: string): Promise<GitActionOutcome> {
  // Mit Objekt-ID als Quelle setzt -u keinen lokalen Upstream. Erst nach
  // erfolgreichem Push die ursprüngliche lokale Referenz ausdrücklich verknüpfen.
  if (!(await unchanged(run, to, head)) || !(await run.validate()) || !run.current()) return failure('tracking')
  const guarded =
    run.cli.guarded?.(
      run.current,
      async () => (await unchanged(run, to, head)) && (await run.validate()),
      run.uncertain
    ) ?? run.cli
  const resultTracking = await guarded.setTracking(run.target.root, to.branch, to.remote, to.target)
  return output(resultTracking) === undefined ? failure('tracking') : { ok: true }
}
