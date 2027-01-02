/**
 * Welche Werkzeuge der Server `minimap` mit dem ausgelieferten Katalog je Aufrufer nennt (agenten-zugriff/40), am Endpunkt
 * und über stdio. Bewusst wörtlich: Eine neue Operation wird nur mit dem Merkmal `mcpTool` ein Werkzeug und fällt hier
 * auf, mit ihm in der Liste der Werkzeuge, ohne es in `WITHOUT_TOOL`.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { agentApiStdioServer } from '@src/main/adapters/agent-api-stdio/serve'
import { callerScope, createAgentApiGate, createContributedOperations, minimapMcpServer } from '@src/main/agent-api'
import type { McpToolAsker } from '@src/main/ports/mcp-endpoint'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import type { Caller } from '@src/shared/agent-api/caller'
import { isCall, isMcpTool } from '@src/shared/agent-api/define-operation'
import { agentId, codex, U } from '@tests/support/agent-api-example'

const KERNEL_TOOLS = [
  'view_windows',
  'view_show',
  'view_capture',
  'open_view',
  'open_file',
  'open_session',
  'open_ticket',
  'go_back',
  'view_highlight',
  'ecs_list',
  'ecs_inspect',
  'ecs_edit',
  'ecs_simulate',
  'ecs_explain',
  'ecs_replay',
  'autopilots_events',
  'autopilots_list',
  'autopilots_propose',
  'autopilots_withdraw',
  'core_status'
]
/** Zum eigenen Chat, nur für eigene Läufe (remote-control/127, 138, 139, 143, 211). */
const CHAT_TOOLS = [
  'chat_rename',
  'chat_branch',
  'chat_subscribe',
  'chat_subscriptions',
  'chat_unsubscribe',
  'chat_schedule',
  'chat_request-pages'
]
const PAGE_TOOLS = [
  'interactions_capabilities',
  'interactions_create',
  'interactions_update',
  'interactions_wait',
  'interactions_responses',
  'interactions_state',
  'interactions_list',
  'interactions_close',
  'interactions_templates',
  'interactions_template',
  'interactions_create-from-template',
  'interactions_docs',
  'interactions_define-component'
]
/** Die zwei festen Werkzeuge (agenten-zugriff/41); jeder Aufrufer bekommt sie. */
const FIXED = ['search-catalog', 'call-operation']

/** Aufrufe, die bewusst kein Werkzeug sind, mit ihrer Kennung; Ströme sind nie eines. */
const WITHOUT_TOOL = [
  'chat.scheduled',
  'chat.unschedule',
  'chat.links',
  'core.start-recording',
  'core.stop-recording',
  'core.recording',
  'catalog.list',
  'catalog.describe',
  'board.show',
  'board.create-ticket',
  'board.move-ticket',
  'board.check-root',
  'board.ticket-image',
  'board.plan-templates',
  'board.check-files',
  'board.feature-plans',
  'board.review-history',
  'board.point-evidence',
  'board.point-asset',
  'board.extra-choices',
  'board.return-history',
  'board.recheck-files',
  'board.independent-review',
  'board.runbook',
  'board.review-notes',
  'board.review-design',
  'board.assignment',
  'board.check-criterion',
  'board.remove-criterion',
  'board.plan-criterion',
  'board.add-criterion',
  'board.resolve-ticket',
  'board.reopen-ticket',
  'board.archive-ticket',
  'board.restore-ticket',
  'board.add-reference',
  'board.remove-reference',
  'board.link-session',
  'board.unlink-session',
  'board.set-status',
  'board.create-feature',
  'board.edit-feature',
  'board.assign-epic',
  'board.sunset-feature',
  'board.revive-feature',
  'board.link-feature-session',
  'board.unlink-feature-session',
  'board.link-epic-session',
  'board.set-review-history',
  'board.save-config',
  'board.store-config-in-repo',
  'board.save-template',
  'board.delete-template',
  'board.seed-templates',
  'board.save-local-template',
  'board.delete-local-template',
  'board.seed-local-templates',
  'board.undo-quick-acceptance',
  'board.report-bug',
  'board.write-point-text',
  'board.add-point-asset',
  'board.remove-point-asset',
  'board.choose-extra',
  'board.save-runbook',
  'board.begin-assignment',
  'board.begin-review-notes',
  'board.correct-review-notes',
  'board.add-review-note',
  'board.edit-review-note',
  'board.publish-review-note',
  'board.withdraw-objection',
  'board.remove-review-note',
  'board.hand-off-review-notes',
  'board.confirm-review-notes',
  'board.reopen-confirmed-notes',
  'board.decide-ticket',
  'board.quick-accept-ticket',
  'board.adopt-independent-review',
  'board.set-feature-autopilot',
  'board.set-feature-fastlane',
  'board.set-independent-review',
  'board.open-import-source',
  'board.survey-import',
  'board.preview-import',
  'board.ticket-copy',
  'board.show-ticket-copy',
  'workflows.list',
  'workflows.open',
  'workflows.version',
  'workflows.inspect',
  'workflows.export-file',
  'workflows.skill-state',
  'workflows.list-runs',
  'workflows.show-run',
  'workflows.list-triggers',
  'workflows.startable-agents',
  'workflows.effect-plan',
  'workflows.run-basis',
  'workflows.grant',
  'workflows.revoke',
  'workflows.save-secret',
  'workflows.activate',
  'workflows.request-grant',
  'workflows.list-grant-requests',
  'workflows.withdraw-grant-request',
  'workflows.pending-grant-requests',
  'workflows.decide-grant-request',
  'remote.grants',
  'remote.decide-grant',
  'workflows.start',
  'workflows.repeat',
  'workflows.test-service',
  'workflows.deactivate',
  'workflows.catch-up',
  'workflows.pause',
  'workflows.resume',
  'workflows.stop',
  'workflows.cancel',
  'workflows.restart',
  'workflows.fork',
  'workflows.compensate',
  'workflows.answer',
  'workflows.retry',
  'workflows.reconcile',
  'workflows.intercept',
  'workflows.ask-assistant',
  'workflows.create',
  'workflows.save',
  'workflows.copy',
  'workflows.rename',
  'workflows.archive',
  'workflows.remove',
  'workflows.publish',
  'workflows.restore',
  'workflows.import-draft',
  'workflows.skill-write',
  'workflows.skill-rename',
  'workflows.skill-remove',
  'access.journal',
  'access.grant',
  'access.pre-grant',
  'client-tokens.create',
  'client-tokens.revoke',
  'devices.set-rights',
  'devices.revoke',
  'devices.revoke-all',
  'devices.accept-certificate',
  'devices.activity',
  'feedback.list',
  'feedback.read',
  'feedback.save',
  'feedback.remove',
  'feedback.prepare-restart',
  'feedback.restart',
  'feedback.preview',
  'feedback.publish',
  'feedback.reconcile',
  'project-kit.status',
  'project-kit.preview',
  'project-kit.write',
  'project-kit.remove',
  'files.link-target',
  'files.existing-files',
  'files.review-source',
  'files.review-current',
  'files.markdown-current',
  'files.external-image',
  'files.document-image',
  'files.review-notes',
  'files.link-excerpt',
  'files.markdown-links',
  'files.markdown-suggestions',
  'files.read',
  'files.show-preview',
  'plugins.list',
  'sessions.list',
  'sessions.get',
  'sessions.read',
  'sessions.start',
  'sessions.end',
  'sessions.send',
  'sessions.steer',
  'sessions.interrupt',
  'sessions.answer',
  'providers.connection',
  'providers.runtime',
  'providers.capabilities',
  'native.discover',
  'native.folder-files',
  'native.folder-skills',
  'native.folders',
  'sessions.rename',
  'remote.input',
  'remote.projects',
  'remote.arrange-pull',
  'remote.change-pull-check',
  'remote.link-pull-tickets',
  'remote.rank-backlog',
  'remote.report-view',
  'remote.mark-read',
  'remote.answer-question',
  'remote.assign-agent',
  'remote.routines',
  'remote.checks',
  'remote.check-content',
  'remote.check-document',
  'remote.order-check',
  'remote.save-check-group',
  'remote.access-requests',
  'remote.decide-access',
  'git.working-state',
  'git.history',
  'git.show-commit',
  'git.diff',
  'git.compare',
  'git.inspect',
  'git.stashes',
  'git.stash-files',
  'git.sync-info',
  'git.branches',
  'git.discard-preview',
  'git.sessions-in-folder',
  'git.worktree-details',
  'git.worktree-commit',
  'git.worktree-diff',
  'git.review-diff',
  'git.worktree-text',
  'git.file-review',
  'git.markdown-head',
  'git.setup-approval',
  'git.clean-up-preview',
  'git.remove-entries-preview',
  'git.show-worktree-file',
  'canvas.uml',
  'canvas.draw-uml',
  'canvas.draw-architecture',
  'canvas.review-architecture',
  'checks.list',
  'checks.inspect',
  'checks.source',
  'checks.save',
  'checks.remove',
  'checks.link',
  'checks.coverage',
  'checks.run',
  'checks.cancel',
  'checks.results',
  'checks.metrics',
  'pull-requests.list',
  'pull-requests.inspect',
  'pull-requests.workflow-runs',
  'pull-requests.workflow-logs',
  'pull-requests.claim',
  'pull-requests.link-tickets'
]

const ownRun: Caller = {
  kind: 'minimap-agent',
  agentId,
  environment: U,
  run: { provider: 'claude', workdir: U, runId: 'r1' }
}

/** Ein Tor über dem ganzen Katalog, alles an; gerufen wird nichts. */
function openGate() {
  const handler = { scope: callerScope, run: async () => ({ reason: 'operation-failed' as const }) }
  const contributed = createContributedOperations(AGENT_OPERATIONS)
  contributed.add({ handlers: Object.fromEntries(AGENT_OPERATIONS.map(({ id }) => [id, handler])) })
  const access = { check: () => ({ ok: true, level: 'control' }) as const }
  return createAgentApiGate({ operations: [], handlers: {}, access, contributed })
}

const asker: McpToolAsker = {
  client: { session: 's1', server: 'minimap', name: undefined, version: undefined },
  folder: undefined
}

const closing: (() => Promise<unknown>)[] = []
afterEach(async () => {
  for (const close of closing.splice(0).reverse()) await close()
})

async function overStdio(caller: Caller): Promise<string[]> {
  const gate = openGate()
  const ended = new AbortController()
  const server = agentApiStdioServer({
    operations: AGENT_OPERATIONS,
    answer: async () => ({ reason: 'operation-failed' }),
    list: { ended: ended.signal, ask: async () => gate.available(caller).map(({ id }) => id) }
  })
  closing.push(async () => ended.abort())
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await server.connect(serverSide)
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(clientSide)
  closing.push(() => client.close())
  return (await client.listTools()).tools.map(({ name }) => name)
}

describe.each([
  {
    who: 'ein eigener Lauf',
    caller: ownRun,
    tools: [...KERNEL_TOOLS.slice(0, -1), ...CHAT_TOOLS, ...KERNEL_TOOLS.slice(-1), ...PAGE_TOOLS, ...FIXED]
  },
  { who: 'ein fremder Client', caller: codex, tools: [...KERNEL_TOOLS, ...FIXED] }
])('tools/list für $who', ({ caller, tools }) => {
  it('am Endpunkt', () => {
    const server = minimapMcpServer({ gate: openGate(), callerOf: () => caller })
    expect(server.tools(asker).map(({ name }) => name)).toEqual(tools)
  })

  it('über stdio', async () => {
    expect(await overStdio(caller)).toEqual(tools)
  })
})

it('höchstens 40 Operationen des ausgelieferten Katalogs sind ein eigenes Werkzeug (A26, E104)', () => {
  const count = AGENT_OPERATIONS.filter(isMcpTool).length
  expect(count, 'eine neue Operation bleibt ohne mcpTool: call-operation ruft sie auch so').toBeLessThanOrEqual(40)
})

it('jeder Aufruf ohne das Merkmal mcpTool ist hier genannt (MERKMAL-2)', () => {
  const without = AGENT_OPERATIONS.filter((one) => isCall(one) && !isMcpTool(one)).map(({ id }) => id)
  expect(without, 'vergessen? sonst in WITHOUT_TOOL aufnehmen').toEqual(WITHOUT_TOOL)
})
