/**
 * Die Fähigkeit `pull-request-view` (remote-control/12): offene Pull Requests zum Lesen. Die Liste kommt aus dem Stand
 * auf dem Rechner, erst `read` fragt die Plattform.
 */
import type { ImplOf } from '../../../../shared/capabilities'
import type { PrReason } from '../../../../shared/pull-requests'
import { glanceOf, MAX_TICKETS, prTickets, viewOf, type createPullRequests, type PrParts } from '../../../pull-requests'
import { workflowConfigOf } from '../../../workflow'
import type { PackageSources } from '../../routes/package-sources'

type Service = Pick<ReturnType<typeof createPullRequests>, 'list' | 'inspect'>
type Parts = Pick<PrParts, 'git' | 'files'> &
  Pick<PackageSources, 'boardConfig'> & { workContexts: Pick<PrParts['workContexts'], 'projectId'> }

const refusal = (reason: PrReason) => ({ reason: reason === 'busy' ? 'busy' : 'unavailable' }) as const

export function pullRequestViews(parts: Parts, service: Service): ImplOf<'pull-request-view', 'main'> {
  return {
    async list({ root }) {
      const [project, listed] = await Promise.all([parts.workContexts.projectId(root), service.list(root)])
      if (!('value' in project)) return refusal('unavailable')
      if ('reason' in listed) return refusal(listed.reason)
      const { items, login, syncedAt } = listed.value
      const open = items.filter((pr) => !pr.closed && !pr.merged)
      return { value: { project: project.value, items: open.map((pr) => glanceOf(pr, login)), syncedAt } }
    },
    async read({ root, id }) {
      const listed = await service.list(root)
      if ('reason' in listed) return refusal(listed.reason)
      const pr = listed.value.items.find((item) => item.id === id)
      if (!pr) return { reason: 'missing' }
      const [tickets, config, inspection] = await Promise.all([
        prTickets(parts, root, pr, pr.tickets.slice(0, MAX_TICKETS)),
        workflowConfigOf(parts, root),
        service.inspect(root, id)
      ])
      return { value: { glance: glanceOf(pr, listed.value.login), view: viewOf(pr, tickets, config, inspection) } }
    }
  }
}
