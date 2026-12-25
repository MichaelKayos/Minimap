/**
 * Die Laufzeit der Minimap-Agenten im Zusammenbau (agents-actors-and-personas/71): Nur hier trifft `src/main/agents/`
 * auf Anbieter, Tokens, Inbox und Fenster. Nach außen geht der Port `MinimapAgents` für die Route.
 *
 * - Nachrichten kommen als Ereignis `inbox.message-received` des Katalogs, gelesen werden sie über den Beitrag
 *   `agentChats` der Inbox.
 * - Das Mini-Brain ruft das Tor der Agenten-API ohne Session als `minimap-agent` (agenten-zugriff/22). Ein Zugriff hängt
 *   am Agenten und an der Umgebung; die Sessions seiner Gedanken haben über ihr Token denselben Halter.
 * - Ein Gedanke läuft als Turn im Standardkonto des Ordners, mit einem Token für genau diesen Agenten.
 * - Geöffnete Umgebungen, laufende Gedanken und die Sessions der Chats stehen im Behälter der Beiträge, wie die einer
 *   Erweiterung: Beenden fragt nach ihnen, und die Liste der Sessions zeigt sie nicht.
 */
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { agentIdSchema, type AgentId } from '../../shared/agent-api/caller'
import { shippedAgent } from '../../shared/agents/shipped'
import type { SessionServerCommand } from '../../shared/agent-api/session-server'
import * as v from 'valibot'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import { messages } from '../../shared/i18n/current'
import { minimapAgentCaller, type AgentApiGate } from '../agent-api'
import { createAgentRuntime, type AgentOperations } from '../agents'
import type { PluginContributions } from '../ipc/plugins/contributions'
import type { SessionVariables } from '../mcp-endpoint'
import type { LocalEvents } from '../page/local-events'
import { createStateSource } from '../page/state-source'
import type { AgentProvider } from '../ports/agent-provider'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { McpTokenFile } from '../ports/mcp-endpoint'
import type { MinimapAgents } from '../ports/minimap-agents'
import type { UnattendedAccount } from '../ports/unattended-account'
import type { Prompts } from '../prompts'
import { accountTurns, type ProviderPolicy, type SessionOwnership } from '../providers'

interface MinimapAgentsSources {
  files: EnvironmentFiles
  log: Pick<Logger, 'error'>
  /** Das Geheimnis dieses Rechners für die Namen der Journale (`src/main/agents/journal.ts`). */
  key: McpTokenFile
  prompts: Pick<Prompts, 'filled'>
  contributions: Pick<PluginContributions, 'add' | 'agentChats'>
  events: Pick<LocalEvents, 'every'>
  /** Der Server `minimap` für die Session eines Gedankens, solange `mcpServerMinimap` an ist. */
  server(): SessionServerCommand | undefined
  /** Das Token je Session, gebunden an den genannten Agenten; ohne offene Umgebung keins. */
  tokenOfAgent(agentId: AgentId): SessionVariables
  accounts: Pick<UnattendedAccount, 'of' | 'hold'>
  agentOf(id: string): Pick<AgentProvider, 'turns' | 'authStatus'> | undefined
  policy: Pick<ProviderPolicy, 'turns' | 'allows' | 'accountStop'>
  ownership: Pick<SessionOwnership, 'reserve'>
  /** Das Tor der Agenten-API für das Mini-Brain, unabhängig vom Schalter `mcpServerMinimap`: Der gilt dem Server. */
  gate: Pick<AgentApiGate, 'answer'>
}

/**
 * Eine Nachricht des Menschen in der Inbox. Als Name und Form statt über den Katalog: Das Ereignis gehört der
 * Erweiterung `inbox`, und der Kern übersetzt auch ohne sie.
 */
const HUMAN_MESSAGE = 'inbox.message-received'
const humanMessage = v.object({ environment: absolutePathSchema, from: v.literal('human') })

/** Das Mini-Brain am Tor: Aufrufer ist der Agent selbst, ohne Session und ohne Token. Das Tor prüft den Zugriff. */
function operationsAt(gate: MinimapAgentsSources['gate']): AgentOperations {
  return {
    async read(id, environment, operation) {
      const agent = v.safeParse(agentIdSchema, id)
      if (!agent.success) return { reason: 'no-caller' }
      const answer = await gate.answer({ operation, caller: minimapAgentCaller(agent.output, environment), input: {} })
      return 'reason' in answer ? answer : { text: answer.text ?? JSON.stringify(answer.value) }
    }
  }
}

/** Der Name eines Journals: ohne das Geheimnis nicht zu erraten, darum nie aus einem geklonten Ordner. */
export function journalNames(key: McpTokenFile): (root: AbsolutePath, agentId: string) => Promise<string | undefined> {
  let secret: Promise<string | undefined> | undefined
  async function load(): Promise<string | undefined> {
    const known = await key.read()
    if (known) return known
    const made = randomBytes(32).toString('hex')
    return 'ok' in (await key.write(made)) ? made : undefined
  }
  return async (root, agentId) => {
    secret ??= load()
    const value = await secret
    if (value === undefined) {
      secret = undefined
      return undefined
    }
    return createHmac('sha256', value).update(`${agentId}\0${root}`).digest('hex').slice(0, 32)
  }
}

export function composeMinimapAgents(sources: MinimapAgentsSources): MinimapAgents & Disposable {
  const { accounts, agentOf, policy, contributions } = sources

  /** Angemeldet, in dieser Umgebung erlaubt und ohne Sperre des Kontos. Eine nicht lesbare Anmeldung prüft der Turn selbst. */
  async function connected(environment: AbsolutePath): Promise<boolean> {
    const account = accounts.of(environment)
    if (!account || !policy.allows(environment, { instanceId: account, kind: 'turn', autonomous: true })) return false
    const agent = agentOf(account)
    if (!agent?.turns || policy.accountStop(environment, account)) return false
    const status = await agent.authStatus()
    return status === 'signed-in' || status === 'unknown'
  }

  const changes = createStateSource<[]>()
  const runtime = createAgentRuntime({
    chats: () => contributions.agentChats(),
    files: sources.files,
    journalName: journalNames(sources.key),
    operations: operationsAt(sources.gate),
    thoughts: {
      connected,
      turns: accountTurns(accounts, agentOf, policy),
      reserve(session: SessionId) {
        const lease = sources.ownership.reserve(session)
        return lease && { dispose: () => lease.release(true) }
      },
      access({ cwd, sessionId, agentId }) {
        const server = sources.server()
        const agent = v.safeParse(agentIdSchema, agentId)
        if (!server || !agent.success) return undefined
        const issued = sources.tokenOfAgent(agent.output)({ cwd, sessionId })
        return issued && { server, variables: issued.variables, end: () => issued.end() }
      },
      promptText: (id) => sources.prompts.filled(id)
    },
    definitions: () => [shippedAgent],
    // Ablage und Oberfläche der Aktivierung baut agents-actors-and-personas/77; bis dahin ist kein Agent aktiviert.
    activation: () => undefined,
    changed: () => changes.emit(),
    now: Date.now,
    uuid: () => randomUUID(),
    log: sources.log
  })

  const held: Disposable[] = [
    contributions.add('minimap-agents', {
      running: () => runtime.running(),
      closing: (count) => messages().agentMessages.shipped.closing(count),
      ownSessions: async () => runtime.ownSessions(),
      environmentOpened: (root) => runtime.environmentOpened(root)
    }),
    {
      dispose: sources.events.every(({ name, payload }) => {
        const message = name === HUMAN_MESSAGE ? v.safeParse(humanMessage, payload) : undefined
        if (message?.success) runtime.messageReceived(message.output.environment)
      })
    }
  ]
  return {
    overview: (environment) => runtime.overview(environment),
    stop: (environment, thought) => runtime.stop(environment, thought),
    onChange: (listener) => changes.on(listener),
    dispose() {
      for (const one of held) one.dispose()
      runtime.dispose()
    }
  }
}
