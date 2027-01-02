/**
 * Welche Operationen das Fenster (`owner`) nicht rufen darf, wörtlich und über den ganzen Katalog (agenten-zugriff/43,
 * E268, E145). Beide Listen sind geschlossen: Kommt eine Operation dazu oder fällt eine weg, braucht das eine
 * Entscheidung, und erst danach ändert sich die Liste hier. Gefragt wird durch das Tor mit den echten Handlern des
 * Kerns, je Operation mit einer gültigen Eingabe, damit auch eine Ablehnung nach der Eingabe auffällt.
 */
import { fileExamples } from '@tests/support/file-examples'
import { describe, expect, it, vi } from 'vitest'
import {
  agentApiHandlers,
  callerScope,
  createAgentApiGate,
  createContributedOperations,
  type AgentApiGate
} from '@src/main/agent-api'
import { workflowDefaults } from '@src/main/workflow/config-store'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { isStream } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { defaultImportFields } from '@src/shared/workflow/import/mapping'
import { de } from '@src/shared/i18n/de'
import { recordMarking } from '@src/shared/studio/marking-replay'
import { servicesOver } from '@tests/fakes/agent-board'
import { noCatalog } from '@tests/fakes/agent-catalog'
import { oneProposal } from '@tests/fakes/autopilot-proposals'
import { windowlessCore } from '@tests/fakes/core-status'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeViewWindows } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { owner, U } from '@tests/support/agent-api-example'
import { decisionExamples } from '@tests/support/decision-examples'
import { feedbackExamples } from '@tests/support/feedback-examples'
import { skillExamples } from '@tests/support/skill-examples'
import { firstOf } from '@tests/support/stream-reader'
import { noChats } from '@tests/fakes/own-chat'

const TICKET = '.scratch/alpha/issues/01-a.md'
const ranking = { top: 95, second: null, keyed: false }

const trace = recordMarking([95, undefined, false], 5)
const recorded = { record: 'value' in trace ? trace.value : '' }

const CHANGED = { ticket: TICKET, revision: 'a'.repeat(64) }

const TEMPLATE = { name: 'Neu', description: '', entries: ['ticket'], defaults: [], prompt: 'Text' }

/** Ein Prüfpunkt und eine Notiz (workflow-board/82). */
const NOTE_ID = '4b1d5f0e-3c1a-4d52-9d3e-0a6f2f6f9f77'
const POINT = { pointId: 'criterion:0', revision: 'r1', anchorKey: 'Eins', target: 'point' }
const ONE_NOTE = { ticket: TICKET, id: NOTE_ID, version: 1 }
const NOTES = { ticket: TICKET, targets: [{ id: NOTE_ID, version: 1 }] }

const MAPPING = { fields: defaultImportFields, types: {}, statuses: {} }

const DRAFT = { file: 'a.bpmn', revision: 'a' }
const WORKFLOW = { id: 'a', name: 'A', nodes: [], lanes: [], flows: [] }

/** Je Operation des Kerns eine gültige Eingabe. */
const INPUTS: Readonly<Record<string, object>> = {
  'view.windows': {},
  'view.show': {},
  'view.capture': {},
  'open.view': { view: 'archive' },
  'open.file': { file: 'src/a.ts' },
  'open.session': { session: '11111111-1111-4111-8111-111111111111' },
  'open.ticket': { ticket: TICKET },
  'go.back': {},
  'view.highlight': { ticket: TICKET },
  'ecs.list': {},
  'ecs.inspect': {},
  'ecs.edit': { expected: null, gap: 5 },
  'ecs.simulate': ranking,
  'ecs.explain': ranking,
  'ecs.replay': recorded,
  'board.show': {},
  'board.create-ticket': { feature: 'alpha', title: 'Neu', type: 'task', description: 'Text' },
  'board.move-ticket': { ticket: TICKET, column: 'build', revision: 'a'.repeat(64) },
  'board.watch': {},
  'board.watch-config': {},
  'board.watch-templates': {},
  'board.watch-map': { days: 30 },
  'board.check-root': { root: '.scratch' },
  'board.ticket-image': { ticket: TICKET, src: 'assets/a.png' },
  'board.plan-templates': { origin: 'repo' },
  'board.check-files': { paths: ['README.md'] },
  'board.feature-plans': { feature: 'alpha' },
  'board.review-history': {},
  'board.point-evidence': { ticket: TICKET },
  'board.point-asset': { ticket: TICKET, id: '4b1d5f0e-3c1a-4d52-9d3e-0a6f2f6f9f10' },
  'board.extra-choices': { ticket: TICKET, worktree: '/tree', head: 'a', assignment: 'h' },
  'board.return-history': { ticket: TICKET },
  'board.recheck-files': { ticket: TICKET, id: '4b1d5f0e-3c1a-4d52-9d3e-0a6f2f6f9f10', head: 'a' },
  'board.independent-review': { ticket: TICKET },
  'board.runbook': { ticket: TICKET },
  'board.review-notes': { ticket: TICKET },
  'board.review-design': { ticket: TICKET },
  'board.assignment': { ticket: TICKET },
  'board.check-criterion': { ...CHANGED, index: 0, label: 'a', checked: true },
  'board.remove-criterion': { ...CHANGED, index: 0, label: 'a' },
  'board.plan-criterion': { ...CHANGED, index: 0, label: 'a', plan: null },
  'board.add-criterion': { ...CHANGED, label: 'Neu' },
  'board.resolve-ticket': { ...CHANGED },
  'board.reopen-ticket': { ...CHANGED },
  'board.archive-ticket': { ...CHANGED },
  'board.restore-ticket': { ...CHANGED },
  'board.add-reference': { ...CHANGED, path: 'README.md' },
  'board.remove-reference': { ...CHANGED, path: 'README.md' },
  'board.link-session': { ...CHANGED, session: 's1' },
  'board.unlink-session': { ...CHANGED, sessions: ['s1'] },
  'board.set-status': { ...CHANGED, status: 'wontfix' },
  'board.create-feature': { feature: 'neu', title: 'Neu', description: 'Neu' },
  'board.edit-feature': { feature: 'alpha', revision: '', title: 'Alpha', description: 'Neu' },
  'board.assign-epic': { epic: 'welt', features: [{ feature: 'alpha', revision: '' }] },
  'board.sunset-feature': { feature: 'alpha' },
  'board.revive-feature': { feature: 'alpha' },
  'board.link-feature-session': { feature: 'alpha', session: 's1' },
  'board.unlink-feature-session': { feature: 'alpha', sessions: ['s1'] },
  'board.link-epic-session': { epic: 'welt', session: 's1' },
  'board.set-review-history': { enabled: true },
  'board.save-config': { config: workflowDefaults('de'), revision: '' },
  'board.store-config-in-repo': {},
  'board.save-template': { id: 'neu', template: TEMPLATE },
  'board.delete-template': { id: 'eigen', revision: 'a' },
  'board.seed-templates': {},
  'board.save-local-template': { id: 'neu', template: TEMPLATE },
  'board.delete-local-template': { id: 'eigen', revision: 'a' },
  'board.seed-local-templates': {},
  'board.undo-quick-acceptance': { token: NOTE_ID },
  'board.report-bug': {
    ...{ ticket: TICKET, ticketRevision: 'a', requestId: NOTE_ID, title: 'Leer', actual: 'A', expected: '', steps: '' },
    ...{ pointId: 'p', pointTitle: 'P', revision: 'r1', anchorKey: 'a' }
  },
  'board.write-point-text': { ticket: TICKET, ...POINT, text: 'Neu' },
  'board.add-point-asset': { ticket: TICKET, ...POINT, name: 'a.log', data: 'T0s=' },
  'board.remove-point-asset': { ticket: TICKET, ...POINT, id: NOTE_ID },
  'board.choose-extra': {
    ...{ ticket: TICKET, worktree: '/tree', head: 'b', assignment: 'h1', path: 'a.ts', source: 'open' },
    ...{ stamp: 'd'.repeat(64), decision: 'accept' }
  },
  'board.save-runbook': { ticket: TICKET, version: 'a', steps: [] },
  'board.begin-assignment': { ticket: TICKET, revision: 'a' },
  'board.begin-review-notes': NOTES,
  'board.correct-review-notes': NOTES,
  'board.add-review-note': {
    ...{ ticket: TICKET, note: { kind: 'note', revision: 'r1', anchor: { kind: 'ticket' }, text: 'Neu' } }
  },
  'board.edit-review-note': { ...ONE_NOTE, text: 'Neu' },
  'board.publish-review-note': { ...ONE_NOTE, as: 'note' },
  'board.withdraw-objection': ONE_NOTE,
  'board.remove-review-note': ONE_NOTE,
  'board.hand-off-review-notes': NOTES,
  'board.confirm-review-notes': NOTES,
  'board.reopen-confirmed-notes': NOTES,
  ...decisionExamples({ ticket: TICKET, revision: 'a' }),
  'board.ticket-copy': { ticket: TICKET },
  'board.show-ticket-copy': { ticket: TICKET, slot: 'p1' },
  'workflows.list': {},
  'workflows.open': { file: 'Review.bpmn' },
  'workflows.version': { id: 'review', version: '1' },
  'workflows.inspect': { text: 'a' },
  'workflows.export-file': { file: 'Review.bpmn', revision: 'a', personal: false, format: 'xml' },
  'workflows.skill-state': { id: 'review', version: '1' },
  'workflows.watch-runs': {},
  'workflows.watch-triggers': {},
  'workflows.watch-stack': {},
  'workflows.list-runs': {},
  'workflows.show-run': { run: 'lauf' },
  'workflows.list-triggers': {},
  'workflows.startable-agents': {},
  'workflows.effect-plan': { id: 'review', version: '1', file: 'Review.bpmn' },
  'workflows.run-basis': { runId: 'lauf', head: 'a'.repeat(40) },
  'workflows.grant': { right: { kind: 'interceptor', runId: 'lauf', sequence: 1, interceptor: 'wache' } },
  'workflows.revoke': { file: 'Review.bpmn' },
  'workflows.save-secret': { name: 'registry', value: 'geheim' },
  'workflows.activate': { plan: { id: 'review', version: '1', file: 'Review.bpmn', permissions: [] }, values: {} },
  'workflows.request-grant': { id: 'review', version: '1', file: 'Review.bpmn', reason: 'Prüft den Fix.' },
  'workflows.list-grant-requests': {},
  'workflows.withdraw-grant-request': { request: 'bitte' },
  'workflows.pending-grant-requests': {},
  'workflows.decide-grant-request': { request: 'bitte', seen: 'a', decision: 'decline' },
  'workflows.start': { id: 'review', version: '1', file: 'Review.bpmn', values: { go: true } },
  'workflows.repeat': {
    path: '.scratch/a/issues/01-a.md',
    hash: 'h',
    index: 0,
    head: 'a'.repeat(40),
    id: 'review',
    version: '1'
  },
  'workflows.test-service': {
    id: 'review',
    version: '1',
    file: 'Review.bpmn',
    nodeId: 'eins',
    runId: 'probe',
    confirmed: true
  },
  'workflows.deactivate': { file: 'Review.bpmn' },
  'workflows.catch-up': { file: 'Review.bpmn', next: 1, decision: 'latest' },
  'workflows.pause': { runId: 'lauf', sequence: 1 },
  'workflows.resume': { runId: 'lauf', sequence: 1 },
  'workflows.stop': { runId: 'lauf', sequence: 1 },
  'workflows.cancel': { runId: 'lauf', sequence: 1 },
  'workflows.restart': { runId: 'lauf', sequence: 1 },
  'workflows.fork': { runId: 'lauf', sequence: 1 },
  'workflows.compensate': { runId: 'lauf', sequence: 1, targetId: 'zurueck' },
  'workflows.answer': { runId: 'lauf', sequence: 1, invocationId: 1, questionId: 'frage', answer: 'accept' },
  'workflows.retry': { runId: 'lauf', sequence: 1, invocationId: 1 },
  'workflows.reconcile': { runId: 'lauf', sequence: 1, invocationId: 1, outcome: 'completed' },
  'workflows.intercept': { runId: 'lauf', sequence: 1, skip: 'wache' },
  'workflows.ask-assistant': {
    mode: 'analysis',
    instructions: 'Was fehlt?',
    definition: { id: 'd', name: 'D', nodes: [], lanes: [], flows: [] }
  },
  'workflows.create': { file: 'a.bpmn', definition: WORKFLOW },
  'workflows.save': { ...DRAFT, definition: WORKFLOW },
  'workflows.copy': { ...DRAFT, next: 'b.bpmn', id: 'b' },
  'workflows.rename': { ...DRAFT, next: 'b.bpmn' },
  'workflows.archive': { ...DRAFT, archived: true },
  'workflows.remove': DRAFT,
  'workflows.publish': { ...DRAFT, version: '1' },
  'workflows.restore': { ...DRAFT, next: 'b.bpmn', id: 'b' },
  ...skillExamples({ id: 'review', version: '1' }),
  'workflows.import-draft': { text: '<a/>', file: 'b.bpmn', id: 'b', mappings: [] },
  'autopilots.events': {},
  'autopilots.list': {},
  'autopilots.propose': { name: 'A', template: 't', trigger: { event: 'pull-requests.opened' } },
  'autopilots.withdraw': { proposal: 'p-1' },
  'chat.rename': { name: 'Projektleitung' },
  'chat.branch': { task: 'Export bauen' },
  'chat.subscribe': { file: 'plan.md' },
  'chat.subscriptions': {},
  'chat.unsubscribe': {},
  'chat.schedule': { minutes: 30, reason: 'Nachsehen' },
  'chat.scheduled': {},
  'chat.unschedule': {},
  'chat.request-pages': {},
  'chat.links': {},
  'core.status': {},
  ...fileExamples(TICKET, CHANGED.revision),
  'plugins.list': {},
  'core.start-recording': {},
  'core.stop-recording': {},
  'core.recording': {},
  'board.open-import-source': { source: '/quelle' },
  'board.survey-import': { source: '/quelle', fields: defaultImportFields },
  'board.preview-import': { source: '/quelle', mapping: MAPPING },
  'board.run-import': { source: '/quelle', mapping: MAPPING },
  'sessions.start': { kind: 'native', provider: 'codex', prompt: 'Hallo' },
  'sessions.end': { session: '11111111-1111-4111-8111-111111111111' },
  'sessions.rename': { session: '11111111-1111-4111-8111-111111111111', name: 'Plan' },
  'sessions.send': { session: 's1', prompt: 'Hallo' },
  'sessions.steer': { session: 's1', prompt: 'Hallo' },
  'sessions.interrupt': { session: 's1' },
  'sessions.timeline': { session: 's1' },
  'sessions.answer': { session: 's1', runId: 'run', requestId: 'r', actionId: 'a', subject: 'Plan', decision: 'deny' },
  'providers.connection': { provider: 'codex' },
  'providers.runtime': { provider: 'codex' },
  'providers.capabilities': { provider: 'codex' },
  'native.discover': { session: '11111111-1111-4111-8111-111111111111' },
  'native.folder-files': { provider: 'codex' },
  'native.folder-skills': { provider: 'codex' },
  'native.folders': {},
  'sessions.list': {},
  'sessions.get': { session: '11111111-1111-4111-8111-111111111111' },
  'sessions.watch': {},
  'sessions.read': { session: '11111111-1111-4111-8111-111111111111' },
  'catalog.list': {},
  'catalog.describe': { operation: 'view.show' },
  'access.journal': {},
  'access.grant': { holder: { kind: 'client', clientId: 'codex-1' }, level: 'see', duration: '15m' },
  'access.pre-grant': { holder: { kind: 'client', clientId: 'codex-1' }, level: 'see' },
  'client-tokens.create': { name: 'Codex' },
  'client-tokens.revoke': { clientId: 'codex-1' },
  'devices.set-rights': { device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', control: true },
  'devices.revoke': { device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' },
  'remote.screen': { session: 's1' },
  'remote.input': { session: 's1', kind: 'prompt', prompt: 'Test', sequence: 1 },
  'remote.projects': {},
  'remote.grants': { project: '72735b70-acda-4680-820c-de02ba3f46b4' },
  'remote.decide-grant': {
    ...{ project: '72735b70-acda-4680-820c-de02ba3f46b4', request: 'bitte', seen: 'a' },
    ...{ decision: 'decline', confirmed: true }
  },
  'remote.arrange-pull': {
    project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
    pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
    spot: { how: 'top' }
  },
  'remote.change-pull-check': {
    project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
    order: {
      pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
      change: { kind: 'remove', name: 'lint', revision: 'r1' },
      confirmed: true
    }
  },
  'remote.link-pull-tickets': {
    project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
    order: { pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', link: ['.scratch/a/issues/01-a.md'], unlink: [] }
  },
  'remote.rank-backlog': {
    project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
    kind: 'epic',
    id: 'bau',
    spot: { how: 'top' },
    revision: 'r1'
  },
  'remote.report-view': { shown: true, step: 1 },
  'remote.mark-read': { session: 's1', sequence: 1 },
  'remote.answer-question': { session: 's1', question: 'q1', answer: { version: 1, eventId: 'e1', action: 'decline' } },
  'remote.assign-agent': { session: 's1', more: [], agent: 'agent:design' },
  'remote.routines': { project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21', action: { kind: 'list' } },
  'remote.checks': { project: '72735b70-acda-4680-820c-de02ba3f46b4' },
  'remote.check-content': { project: '72735b70-acda-4680-820c-de02ba3f46b4', name: 'lint' },
  'remote.check-document': {
    ...{ project: '72735b70-acda-4680-820c-de02ba3f46b4', name: 'dod' },
    commit: 'a'.repeat(40)
  },
  'remote.order-check': {
    project: '72735b70-acda-4680-820c-de02ba3f46b4',
    name: 'lint',
    version: '1',
    order: 'run',
    confirmed: true
  },
  'remote.save-check-group': { project: '72735b70-acda-4680-820c-de02ba3f46b4', title: 'Kriterien', required: true },
  'remote.access-requests': { project: '72735b70-acda-4680-820c-de02ba3f46b4' },
  'remote.decide-access': {
    project: '72735b70-acda-4680-820c-de02ba3f46b4',
    holder: { kind: 'client', clientId: 'codex-1' },
    since: 1,
    decision: 'decline',
    confirmed: true
  },
  'devices.revoke-all': {},
  'devices.accept-certificate': { fingerprint: 'AB:'.repeat(31) + 'AB' },
  'devices.activity': { id: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' },
  ...feedbackExamples,
  'events.subscribe': {},
  'project-kit.status': {},
  'project-kit.preview': { action: 'write' },
  'project-kit.write': { token: 'a'.repeat(64), replace: false },
  'project-kit.remove': { token: 'a'.repeat(64), replace: false }
}

function kernelGate(): AgentApiGate {
  const { open, views } = fakeViewWindows()
  views.changed(open(1, U), { subject: { kind: 'page', page: 'archive' }, included: true })
  const files = memoryFiles({ 'src/a.ts': 'a', [TICKET]: '# A' })
  const handlers = agentApiHandlers({
    services: servicesOver(files),
    ecsModel: noEcsModel,
    core: windowlessCore(),
    catalog: noCatalog,
    autopilots: oneProposal('p-1'),
    chats: noChats,
    views,
    capture: fakeWindowCapture().capture,
    words: () => ({ page: de.sidebar.pageContext, status: de.status }),
    steering: { steer: async () => 'shown' },
    files,
    nameOf: () => 'Codex'
  })
  const access = { check: vi.fn(), peek: vi.fn(), onChange: () => ({ dispose: () => {} }) }
  return createAgentApiGate({ operations: KERNEL_OPERATIONS, handlers, access })
}

/** Der Grund, mit dem das Tor dem Fenster antwortet, sonst `ok`. */
async function reasonFor(gate: AgentApiGate, operation: string, input: object): Promise<string> {
  const answer = KERNEL_OPERATIONS.some((one) => one.id === operation && isStream(one))
    ? await firstOf((signal) => gate.forWindow.subscribe({ operation, caller: owner, input, signal }))
    : await gate.forWindow.answer({ operation, caller: owner, input })
  return 'reason' in answer ? answer.reason : 'ok'
}

describe('Was das Tor dem Fenster (owner) verwehrt', () => {
  it('sind vom Kern die acht Operationen aus E268, die zwei Bitten um eine Freigabe (checks/11), die zum eigenen Chat und die reinen Geräteoperationen', async () => {
    expect(Object.keys(INPUTS).toSorted()).toEqual(KERNEL_OPERATIONS.map(({ id }) => id).toSorted())
    const gate = kernelGate()
    const refused: string[] = []
    for (const [operation, input] of Object.entries(INPUTS)) {
      const reason = await reasonFor(gate, operation, input)
      // Eine ungültige Eingabe erreichte den Handler nicht und verdeckte seine Ablehnung.
      expect(reason, operation).not.toBe('invalid-input')
      if (reason === 'no-access') refused.push(operation)
    }
    expect(refused).toEqual([
      'open.view',
      'open.file',
      'open.session',
      'open.ticket',
      'go.back',
      'view.highlight',
      'workflows.request-grant',
      'workflows.withdraw-grant-request',
      'autopilots.propose',
      'autopilots.withdraw',
      'chat.rename',
      'chat.branch',
      'chat.subscribe',
      'chat.subscriptions',
      'chat.unsubscribe',
      'chat.schedule',
      'chat.scheduled',
      'chat.unschedule',
      'chat.request-pages',
      'chat.links',
      'remote.screen',
      'remote.input',
      'remote.projects',
      'remote.grants',
      'remote.decide-grant',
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
      'remote.decide-access'
    ])
  })

  it('sind von den Kern-Erweiterungen genau die 13 interactions.*, die nur eigene Läufe rufen (E145)', async () => {
    const contributed = createContributedOperations()
    const run = async () => ({ reason: 'operation-failed' as const })
    contributed.add({
      handlers: Object.fromEntries(contributed.operations.map(({ id }) => [id, { scope: callerScope, run }]))
    })
    const gate = createAgentApiGate({ operations: [], handlers: {}, access: { check: vi.fn() }, contributed })
    expect([...KERNEL_OPERATIONS, ...contributed.operations]).toEqual(AGENT_OPERATIONS)
    const refused: string[] = []
    for (const { id } of contributed.operations) if ((await reasonFor(gate, id, {})) === 'no-access') refused.push(id)
    expect(refused).toEqual([
      'interactions.capabilities',
      'interactions.create',
      'interactions.update',
      'interactions.wait',
      'interactions.responses',
      'interactions.state',
      'interactions.list',
      'interactions.close',
      'interactions.templates',
      'interactions.template',
      'interactions.create-from-template',
      'interactions.docs',
      'interactions.define-component'
    ])
  })
})
