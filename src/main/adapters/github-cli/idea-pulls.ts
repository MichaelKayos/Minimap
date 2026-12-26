/** GitHub für den Draft-PR einer Idee (remote-control/22): Sichtbarkeit, der eine Pull Request zum Branch, Anlegen. */
import * as v from 'valibot'
import { HANDOVER_LABEL } from '../../../shared/pull-request-handover'
import type { BranchPull, IdeaPulls, PublishReply } from '../../ports/idea-publish'
import type { GitHubCall } from './command'
import { api } from './pr-remote'

const info = v.object({
  full_name: v.string(),
  private: v.boolean(),
  default_branch: v.string(),
  permissions: v.optional(v.object({ push: v.boolean() }))
})
const pull = v.object({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  state: v.picklist(['open', 'closed']),
  body: v.nullable(v.string()),
  labels: v.array(v.object({ name: v.string() })),
  head: v.object({ ref: v.string(), sha: v.string(), repo: v.nullable(v.object({ full_name: v.string() })) })
})
const same = (one: string | undefined, other: string): boolean => one?.toLowerCase() === other.toLowerCase()

export function ideaPulls(gh: GitHubCall): IdeaPulls {
  async function find(repository: string, branch: string): Promise<PublishReply<BranchPull | null>> {
    const head = encodeURIComponent(`${repository.split('/')[0]}:${branch}`)
    const answer = await api(gh, `repos/${repository}/pulls?state=all&per_page=50&head=${head}`)
    const read = v.safeParse(v.array(pull), answer)
    if (!read.success) return { reason: 'github' }
    const own = read.output.filter(({ head: { ref, repo } }) => ref === branch && same(repo?.full_name, repository))
    const open = own.find(({ state }) => state === 'open')
    if (open) {
      const handed = open.labels.some(({ name }) => name === HANDOVER_LABEL)
      return { value: { number: open.number, head: open.head.sha, body: open.body ?? '', handed } }
    }
    return own.length ? { reason: 'closed' } : { value: null }
  }
  return {
    find,
    async repository(name) {
      if ((await gh(['auth', 'status', '--hostname', 'github.com', '--active'])) !== true)
        return { reason: 'signed-out' }
      const read = v.safeParse(info, await api(gh, `repos/${name}`))
      // Ein umbenanntes Repository antwortet unter seinem neuen Namen: Dorthin zeigt `origin` nicht.
      if (!read.success || !same(read.output.full_name, name)) return { reason: 'github' }
      const { permissions, private: hidden, default_branch: base } = read.output
      return permissions?.push ? { value: { isPublic: !hidden, base } } : { reason: 'rights' }
    },
    async create(repository, { base, branch, title, body }) {
      const fields = ['-f', `base=${base}`, '-f', `head=${branch}`, '-f', `title=${title}`, '-f', `body=${body}`]
      await api(gh, `repos/${repository}/pulls`, '-X', 'POST', '-F', 'draft=true', ...fields)
      // Ob er entstand, sagt GitHub selbst: Eine verlorene Antwort führt so nie zu einem zweiten.
      const found = await find(repository, branch)
      if ('reason' in found) return found
      return found.value ? { value: found.value.number } : { reason: 'github' }
    },
    async describe(repository, number, body) {
      const answer = await api(gh, `repos/${repository}/pulls/${number}`, '-X', 'PATCH', '-f', `body=${body}`)
      return v.is(pull, answer)
    }
  }
}
