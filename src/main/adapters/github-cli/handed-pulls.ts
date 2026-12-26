/**
 * Der Anspruch des Autopiloten auf einen übergebenen Pull Request (remote-control/24). Die Referenz
 * `refs/minimap/claims/pr-<Nummer>` kann GitHub nur einmal anlegen; sie zeigt auf einen eigenen Commit, dessen Nachricht
 * den Anspruch nennt. So erkennt ein Rechner nach einer verlorenen Antwort seinen eigenen. Erst danach liest er das
 * Label erneut: Wer zurücknimmt, entfernt es und sieht dann nach dem Anspruch (`handover.ts`).
 */
import * as v from 'valibot'
import { HANDOVER_LABEL, handoverOf, QUESTION_LABEL, RUNNING_LABEL } from '../../../shared/pull-request-handover'
import type { HandedPullsRemote, WaitingPull } from '../../ports/handed-pulls'
import { claimOf, claimRef } from './handed-claim'
import type { GitHubCall } from './command'
import { api, item, readPull } from './pr-remote'

const names = v.array(v.object({ name: v.string() }))
const issues = v.array(v.object({ number: v.number(), pull_request: v.optional(v.unknown()), labels: names }))
const events = v.array(
  v.array(
    v.object({
      event: v.string(),
      actor: v.nullish(v.object({ login: v.string() })),
      label: v.optional(v.object({ name: v.string() }))
    })
  )
)
const permission = v.object({ permission: v.string() })
const commit = v.object({ sha: v.string(), message: v.string(), tree: v.object({ sha: v.string() }) })

const messageOf = (claim: string): string => `Minimap ${claim}`

export function handedPulls(gh: GitHubCall): HandedPullsRemote {
  /** Wem der Anspruch gehört: `null` niemandem, `undefined` ohne Antwort. */
  async function ownerOf(repository: string, number: number) {
    const claim = await claimOf(gh, repository, number)
    if (!claim) return claim
    if (claim.foreign) return 'foreign'
    const read = v.safeParse(commit, await api(gh, `repos/${repository}/git/commits/${claim.sha}`))
    return read.success ? read.output.message.trim() : undefined
  }

  /** Hat das Label jemand mit Schreibrecht gesetzt? Tickets sind Anweisungen an einen Agenten ohne Aufsicht. */
  async function trusted(repository: string, number: number): Promise<boolean | undefined> {
    const pages = v.safeParse(
      events,
      await api(gh, `repos/${repository}/issues/${number}/events?per_page=100`, '--paginate', '--slurp')
    )
    if (!pages.success) return undefined
    const last = pages.output
      .flat()
      .findLast(({ event, label }) => event === 'labeled' && label?.name === HANDOVER_LABEL)
    if (!last?.actor) return false
    const login = encodeURIComponent(last.actor.login)
    const read = v.safeParse(permission, await api(gh, `repos/${repository}/collaborators/${login}/permission`))
    return read.success ? ['admin', 'maintain', 'write'].includes(read.output.permission) : undefined
  }

  /** Der Pull Request, wenn der Autopilot ihn beginnen darf; `null`, wenn nicht. */
  async function startable(repository: string, number: number): Promise<WaitingPull | null | undefined> {
    const row = await readPull(gh, repository, number)
    if (!row) return undefined
    const pr = item(repository, row)
    if (row.head.repo?.full_name.toLowerCase() !== repository.toLowerCase()) return null
    if (!row.draft || pr.closed || pr.merged || pr.blockers.length || handoverOf(pr) !== 'queued') return null
    // Der Name steht in einem Befehl für den Agenten.
    if (!/^[\w.][\w./-]*$/.test(row.head.ref)) return null
    const allowed = await trusted(repository, number)
    if (!allowed) return allowed === undefined ? undefined : null
    return { number, branch: row.head.ref, head: row.head.sha, description: pr.description }
  }

  async function dropClaim(repository: string, number: number, claim: string): Promise<boolean> {
    const owner = await ownerOf(repository, number)
    if (owner === undefined) return false
    if (owner !== messageOf(claim)) return true
    await api(gh, `repos/${repository}/git/${claimRef(number)}`, '-X', 'DELETE', '--silent')
    return (await claimOf(gh, repository, number)) === null
  }

  async function createClaim(repository: string, { number, head }: WaitingPull, claim: string): Promise<void> {
    const base = v.safeParse(commit, await api(gh, `repos/${repository}/git/commits/${head}`))
    if (!base.success) return
    const fields = [
      '-f',
      `message=${messageOf(claim)}`,
      '-f',
      `tree=${base.output.tree.sha}`,
      '-f',
      `parents[]=${head}`
    ]
    const made = v.safeParse(commit, await api(gh, `repos/${repository}/git/commits`, '-X', 'POST', ...fields))
    if (!made.success) return
    const target = ['-f', `ref=${claimRef(number)}`, '-f', `sha=${made.output.sha}`]
    await api(gh, `repos/${repository}/git/refs`, '-X', 'POST', ...target)
  }

  async function labelsOf(repository: string, number: number) {
    const row = await readPull(gh, repository, number)
    return row && { row, names: row.labels.map(({ name }) => name) }
  }

  /** Setzt und entfernt Labels; `true`, wenn GitHub danach genau das nennt. */
  async function label(repository: string, number: number, add: string[], remove: string[]): Promise<boolean> {
    const before = await labelsOf(repository, number)
    if (!before) return false
    const path = `repos/${repository}/issues/${number}/labels`
    const missing = add.filter((name) => !before.names.includes(name))
    const extra = remove.filter((name) => before.names.includes(name))
    if (!missing.length && !extra.length) return true
    if (missing.length) await api(gh, path, '-X', 'POST', ...missing.flatMap((name) => ['-f', `labels[]=${name}`]))
    for (const name of extra) await api(gh, `${path}/${encodeURIComponent(name)}`, '-X', 'DELETE')
    const after = await labelsOf(repository, number)
    return (
      !!after && add.every((name) => after.names.includes(name)) && !remove.some((name) => after.names.includes(name))
    )
  }

  return {
    async waiting(repository) {
      const query = `state=open&labels=${HANDOVER_LABEL}&sort=created&direction=asc&per_page=100`
      const read = v.safeParse(issues, await api(gh, `repos/${repository}/issues?${query}`))
      if (!read.success) return undefined
      const numbers: number[] = []
      for (const { number, pull_request: pull, labels } of read.output) {
        const begun = labels.some(({ name }) => name === RUNNING_LABEL || name === QUESTION_LABEL)
        if (!pull || begun || (await claimOf(gh, repository, number)) !== null) continue
        if (await startable(repository, number)) numbers.push(number)
      }
      return numbers
    },
    async claim(repository, number, claim) {
      let owner = await ownerOf(repository, number)
      if (owner === null) {
        const pull = await startable(repository, number)
        if (!pull) return pull === null ? { reason: 'withdrawn' } : undefined
        await createClaim(repository, pull, claim)
        owner = await ownerOf(repository, number)
      }
      if (!owner) return undefined
      if (owner !== messageOf(claim)) return { reason: 'taken' }
      const pull = await startable(repository, number)
      if (pull) return { value: pull }
      if (pull === undefined) return undefined
      return (await dropClaim(repository, number, claim)) ? { reason: 'withdrawn' } : undefined
    },
    async state(repository, number) {
      const found = await labelsOf(repository, number)
      if (!found) return undefined
      if (found.row.state !== 'open' || !found.names.includes(HANDOVER_LABEL)) return 'ended'
      return found.names.includes(QUESTION_LABEL) ? 'question' : 'running'
    },
    show: (repository, number, state) =>
      state === 'question'
        ? label(repository, number, [QUESTION_LABEL], [RUNNING_LABEL])
        : label(repository, number, [RUNNING_LABEL], [QUESTION_LABEL]),
    async release(repository, number, claim, finished) {
      const owner = await ownerOf(repository, number)
      if (owner === undefined) return false
      // Fremde Labels nie anfassen: Hält ein anderer den Anspruch, ist hier nichts mehr zu lösen.
      if (owner !== null && owner !== messageOf(claim)) return true
      const labels = [RUNNING_LABEL, QUESTION_LABEL, ...(finished ? [HANDOVER_LABEL] : [])]
      if (owner !== null && !(await label(repository, number, [], labels))) return false
      return dropClaim(repository, number, claim)
    }
  }
}
