/** Inbox und Agenten aus Sicht der Handyseite: beantwortet ihre Adressen wie der Rechner. Teil von `fake-computer.ts`. */
import { vi } from 'vitest'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import { idIn, remoteItems, remotePaths } from '@src/shared/remote'
import type { RemoteAgent, RemoteAgentDone, RemoteAgentOrder, RemoteAgentProject } from '@src/shared/remote/agents'
import type { RemoteInboxChat, RemoteInboxDone, RemoteInboxList, RemoteInboxOrder } from '@src/shared/remote/inbox'

const reviewer = { address: 'agent:reviewer', name: 'Reviewer' }

export function fakeInbox() {
  const list: RemoteInboxList = { rows: [], projects: [] }
  const chats = new Map<string, RemoteInboxChat>()
  const team: RemoteAgentProject[] = []
  /** Je `<Projekt>/<Agent>`. */
  const agents = new Map<string, RemoteAgent>()
  const act = vi.fn<(order: RemoteInboxOrder) => RemoteInboxDone | 'lost'>(({ move }) => ({
    chat: 'chat' in move ? move.chat : crypto.randomUUID()
  }))
  const change = vi.fn<(order: RemoteAgentOrder) => RemoteAgentDone>((order) => ({
    id: order.kind === 'approve' ? order.id : 'neu'
  }))
  const missing = () => new Response('', { status: 404 })
  const found = (answer: object | undefined) => (answer ? Response.json(answer) : missing())

  return {
    list,
    chats,
    team,
    agents,
    act,
    change,
    /** Eine Unterhaltung mit dem Agenten Reviewer; `part` ergänzt, was geöffnet zu sehen ist. */
    add(id: string, part: Partial<Omit<RemoteInboxChat, 'row'>> & { row?: Partial<RemoteInboxChat['row']> } = {}) {
      const row = {
        ...{ id, title: id, agents: ['Reviewer'], excerpt: 'Fertig.', project: 'minimap', quietMs: 60_000 },
        ...part.row
      }
      list.rows.push(row)
      const messages = [{ id: 'm', from: 'Reviewer', agoMs: 60_000, body: 'Fertig.' }]
      chats.set(id, { messages, earlier: 0, orders: [], contacts: [reviewer], ...part, row })
    },
    /** Ein Projekt, dessen Agent Reviewer schon freigegeben ist. */
    addProject(id: string, name: string) {
      list.projects.push({ id, name, contacts: [reviewer] })
      const { activation, capabilityProfile } = editableProfile()
      const agent = { id: 'reviewer', name: 'Reviewer', description: 'Prüft', activation, capabilityProfile }
      team.push({ id, name, team: { agents: [{ ...agent, provider: 'claude-code' }], broken: [], templates: [] } })
      agents.set(id + '/reviewer', {
        version: 'v1',
        fields: { ...editableProfile(), name: 'Reviewer', description: 'Prüft', body: 'Du prüfst.' }
      })
    },
    /** `undefined`: keine ihrer Adressen. */
    read(path: string): Response | undefined {
      if (path === remotePaths.inbox) return Response.json(list)
      if (path === remotePaths.agents) return Response.json(team)
      const chat = idIn(remoteItems.inboxChat, path)
      if (chat !== undefined) return found(chats.get(chat))
      const agent = idIn(remoteItems.agent, path)
      return agent === undefined ? undefined : found(agents.get(agent))
    },
    receive(path: string, body: unknown): Response | undefined {
      if (path === remotePaths.agents) return Response.json(change(body as RemoteAgentOrder))
      if (path !== remotePaths.inbox) return undefined
      const done = act(body as RemoteInboxOrder)
      if (done === 'lost') throw new TypeError('Failed to fetch')
      return Response.json(done)
    }
  }
}
