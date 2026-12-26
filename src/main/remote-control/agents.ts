/**
 * Die Agenten der offenen Projekte auf dem Handy (remote-control/81). Der Kern kennt nur die Fähigkeit `agent-profiles`;
 * das Handy nennt ein Projekt mit seiner Kennung, nie mit einem Pfad.
 */
import type { RemoteAgentDone } from '../../shared/remote/agents'
import type { RemoteAgents } from '../ports/remote-control'
import type { projectIds } from './phone-ids'
import type { AgentProfiles } from './sources'
import type { remoteSessions } from './visible-sessions'

interface AgentParts {
  source: () => AgentProfiles | undefined
  remote: Pick<ReturnType<typeof remoteSessions>, 'openProjects' | 'isOpen'>
  projects: Pick<ReturnType<typeof projectIds>, 'idOf' | 'projectOf'>
  current: () => boolean
}

const unavailable = { reason: 'unavailable' } as const
const uncertain = { reason: 'uncertain' } as const

export function remoteAgents({ source, remote, projects, current }: AgentParts): RemoteAgents {
  return {
    available: () => current() && !!source(),
    async list() {
      const offer = source()
      if (!offer || !current()) return []
      const read = await Promise.all(
        remote.openProjects().map(async ({ path, name }) => ({
          path,
          name,
          listed: await offer.list({ root: path }).catch(() => unavailable)
        }))
      )
      const seen = new Set<string>()
      return read.flatMap(({ path, name, listed }) => {
        const id = projects.idOf(path)
        if (id === undefined) return []
        if ('reason' in listed) return [{ id, name }]
        const { inbox, ...team } = listed.value
        // Alle Worktrees eines Projekts teilen sich seine Agenten.
        if (seen.has(inbox)) return []
        seen.add(inbox)
        return [{ id, name, team }]
      })
    },
    async read(project, id) {
      const root = projects.projectOf(project)?.path
      const answer =
        root &&
        (await source()
          ?.read({ root, id })
          .catch(() => unavailable))
      if (!answer || !current() || !remote.isOpen(root)) return
      if ('value' in answer) return answer.value
      return answer.reason === 'missing' ? undefined : { reason: answer.reason }
    },
    async order(order, authorized): Promise<RemoteAgentDone> {
      const root = projects.projectOf(order.project)?.path
      if (!root || !authorized()) return { reason: 'missing' }
      const offer = source()
      if (!offer) return unavailable
      if (order.kind === 'approve') {
        const { id, token } = order
        const done = await offer.approve({ root, id, token }).catch(() => uncertain)
        return 'value' in done ? { id } : { reason: done.reason }
      }
      const { write, confirmed } = order
      const done = await offer.save({ root, write, confirmed }).catch(() => uncertain)
      return 'value' in done ? done.value : { reason: done.reason }
    }
  }
}
