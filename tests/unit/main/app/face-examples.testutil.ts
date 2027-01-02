/**
 * Je Operation des Kerns eine Eingabe für `face-parity.test.ts`, dazu das Projekt, auf das sie passt. Eine neue Operation ohne
 * Beispiel scheitert beim Übersetzen.
 */
import { sha256OfText } from '@src/main/adapters/node-hash'
import { workflowDefaults } from '@src/main/workflow/config-store'
import { serializeTemplate } from '@src/shared/workflow/templates'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { isCall, type AgentCall } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS, type KernelOperations } from '@src/shared/agent-api/kernel-operations'
import { absolutePath } from '@src/shared/brands'
import { defaultImportFields } from '@src/shared/workflow/import/mapping'
import { recordMarking } from '@src/shared/studio/marking-replay'
import { DRAFT_QUESTION } from '@tests/fakes/assistant-runtime'
import { decisionExamples } from '@tests/support/decision-examples'
import { feedbackExamples } from '@tests/support/feedback-examples'
import { reviewWriteExamples } from '@tests/support/review-write-examples'
import { ASSET_ID, reviewedTicket } from '@tests/support/reviewed-ticket'
import { finishedRun } from '@tests/support/finished-run'
import { runServiceOver } from '@tests/support/run-services'
import { skillExamples } from '@tests/support/skill-examples'
import { workflowProject } from '@tests/support/workflow-project'
import { sid } from '@tests/fakes/session-id'
import { type Input } from '@tests/support/agent-api-faces'

/** Nur Aufrufe; die Ströme prüft `board-streams.test.ts`. */
export type Id = Extract<KernelOperations[number], AgentCall>['id']
export const CALLS = KERNEL_OPERATIONS.flatMap((one) => (isCall(one) ? [one] : []))

export const U = absolutePath('/u')
export const TICKET = '.scratch/alpha/issues/01-a.md'
/** Ein Ticket, dessen Prüfung gespeichert ist (workflow-board/79). */
export const REVIEWED = reviewedTicket('.scratch/beta/issues/07-geprueft.md', 'Geprüft')
/** Ein Projekt mit einem Entwurf und seiner Fassung (workflow-board/73). */
export const WORKFLOWS = await workflowProject('Prüfen')
const WORKFLOW = { file: WORKFLOWS.draft, revision: WORKFLOWS.revision }
const VERSION = { file: WORKFLOWS.published, revision: WORKFLOWS.publishedRevision }
const EMPTY = { id: 'neu', name: 'Neu', nodes: [], lanes: [], flows: [] }
/** Genug eines PNG, damit der Leser es als Bild erkennt. */
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
/** Ein Ticket mit Kriterien, das zweite lässt sich schließen (workflow-board/72). */
export const OPEN = '# 02: B\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [ ] a\n'
export const DONE = OPEN.replace('[ ]', '[x]')
const CHANGED = { ticket: TICKET, revision: sha256OfText('# A') }
export const CRITERIA = { ticket: '.scratch/alpha/issues/02-b.md', revision: sha256OfText(OPEN) }
export const CLOSABLE = { ticket: '.scratch/alpha/issues/03-c.md', revision: sha256OfText(DONE) }
/** Die lokale Konfiguration und eine Vorlage des Projekts (workflow-board/81). */
const CONFIG = workflowDefaults('de')
const TEMPLATE = { name: 'Neu', description: '', entries: ['ticket'], defaults: [], prompt: 'Text' }
export const OWN_TEMPLATE = serializeTemplate({ ...TEMPLATE, name: 'Eigen', entries: ['ticket'] })
const BUG = { actual: 'Leer', expected: 'Voll', steps: '' }
const IMAGE = { type: 'image/png', data: Buffer.from(PNG).toString('base64') }
/** Eine Quelle für den Import und ihre Zuordnung (workflow-board/84). */
const SOURCE = '/u/docs/anforderungen'
export const REQUIREMENTS = { [`${SOURCE}/Suche.md`]: '---\ntype: Feature\n---\n\nFinden.\n' }
const MAPPING = { fields: defaultImportFields, types: { Feature: { level: 'feature' } }, statuses: {} }
export const probe = { top: 95, second: null, keyed: true }
export const model = { id: 'studio:model' }
/** Eine aufgezeichnete Entscheidung, wie das Studio sie ausgibt. */
const recorded = recordMarking([95, 64, true], 30)
export const record = 'value' in recorded ? recorded.value : ''
/** Je Kennung genau dieses eine Beispiel. */
const eachOnce = <Id extends string>(given: Readonly<Record<Id, object>>) =>
  Object.fromEntries(Object.entries(given).map(([id, input]) => [id, [input]])) as unknown as Record<Id, [Input]>
export const examples: Record<Id, readonly [Input, ...Input[]]> = {
  'view.windows': [{}],
  'view.show': [{}, { window: 'window-1' }],
  'view.capture': [{}],
  'open.view': [{ view: 'grid' }, { view: 'board', feature: 'alpha' }],
  'open.file': [{ file: 'README.md', line: 2 }],
  'open.session': [{ session: sid('s1') }],
  'open.ticket': [{ ticket: TICKET }],
  'go.back': [{}],
  'view.highlight': [{ file: 'README.md', line: 2 }, { ticket: TICKET }],
  'ecs.list': [{}, { version: 1 }],
  'ecs.inspect': [{}, { id: 'studio:candidate' }, model],
  'ecs.edit': [{ expected: null, gap: 32 }],
  'ecs.simulate': [probe, { ...probe, second: 64, keyed: false }],
  'ecs.explain': [{ ...probe, second: 64 }],
  'ecs.replay': [{ record }],
  'autopilots.events': [{}],
  'autopilots.list': [{}],
  'autopilots.propose': [
    { name: 'Prüfen', template: 'pruefen' },
    { name: 'Prüfen', workflow: 'pruefen', trigger: { event: 'ticket.moved', where: { to: 'done' } }, parallel: 2 }
  ],
  'autopilots.withdraw': [{ proposal: 'vorschlag-1' }],
  'chat.rename': [{ name: 'Projektleitung' }],
  'chat.branch': [{ task: 'Export bauen' }],
  'chat.subscribe': [
    { event: 'pull-requests.checks-finished', where: { number: '12' }, once: true },
    { file: 'plan.md', days: 1 }
  ],
  'chat.subscriptions': [{}],
  'chat.unsubscribe': [{}, { subscription: 'abo-1' }],
  'chat.schedule': [{ minutes: 30, reason: 'Nachsehen' }],
  'chat.scheduled': [{}],
  'chat.unschedule': [{}],
  'chat.request-pages': [{}],
  'chat.links': [
    {},
    { link: { kind: 'ticket', id: 'alpha/01' }, replace: true },
    { unlink: { kind: 'epic', id: 'handy' } },
    {
      link: [
        { kind: 'ticket', id: 'alpha/01', working: true },
        { kind: 'pull-request', id: '12' }
      ],
      unlink: [{ kind: 'feature', id: 'alpha' }]
    }
  ],
  'core.status': [{}],
  'files.link-target': [{ path: TICKET }],
  'files.existing-files': [{ paths: [TICKET] }],
  'files.review-source': [{ path: TICKET, version: CHANGED.revision }],
  'files.review-current': [{ path: TICKET, version: CHANGED.revision }],
  'files.markdown-current': [{ path: TICKET, expectedHash: 'a'.repeat(40) }],
  'files.external-image': [{ address: 'https://example.org/a.png', once: false }],
  'files.document-image': [{ path: '.scratch/alpha/issues/assets/01-a-1.png' }],
  'files.review-notes': [{ path: TICKET }],
  'files.link-excerpt': [{ path: TICKET }],
  'files.markdown-links': [{ path: TICKET }],
  'files.markdown-suggestions': [{}],
  'files.read': [{ path: TICKET }],
  'files.show-preview': [{ slot: 'p1', path: TICKET }],
  'plugins.list': [{}],
  'core.start-recording': [{}, { minutes: 3 }],
  'core.stop-recording': [{}],
  'core.recording': [{}],
  'catalog.list': [{}],
  'catalog.describe': [{ operation: 'view.show' }, { operation: 'catalog.describe' }],
  'board.show': [{}, { feature: 'alpha' }],
  // Ohne Feature (`null`) geht an der CLI nur als JSON, nicht als Flag; das prüft `board-create-parity.test.ts`.
  'board.create-ticket': [
    { feature: 'alpha', title: 'Zwei', type: 'task', description: 'Etwas.' },
    { feature: 'alpha', title: 'Fehler', type: 'bug', description: 'Leer', bug: BUG, images: [IMAGE] }
  ],
  'board.move-ticket': [
    { ticket: TICKET, revision: sha256OfText('# A'), column: 'build' },
    { ticket: TICKET, revision: sha256OfText('# A'), status: 'ready-for-agent' }
  ],
  'board.check-root': [{ root: '.scratch' }, { root: 'fehlt' }],
  'board.ticket-image': [{ ticket: TICKET, src: 'assets/01-a-1.png' }],
  'board.plan-templates': [{ origin: 'repo' }],
  'board.check-files': [{ paths: ['README.md', 'fehlt.md'] }],
  'board.feature-plans': [{ feature: 'alpha' }],
  'board.review-history': [{}],
  'board.point-evidence': [{ ticket: TICKET }],
  'board.point-asset': [{ ticket: REVIEWED.path, id: ASSET_ID }],
  'board.extra-choices': [{ ticket: TICKET, worktree: '/tree', head: 'a', assignment: 'h' }],
  'board.return-history': [{ ticket: TICKET }],
  'board.recheck-files': [{ ticket: TICKET, id: '4b1d5f0e-3c1a-4d52-9d3e-0a6f2f6f9f10', head: 'a' }],
  'board.independent-review': [{ ticket: TICKET }],
  'board.runbook': [{ ticket: TICKET }],
  'board.review-notes': [{ ticket: TICKET }],
  'board.review-design': [{ ticket: TICKET }],
  'board.assignment': [{ ticket: REVIEWED.path }],
  'board.check-criterion': [{ ...CRITERIA, index: 0, label: 'a', checked: true }],
  'board.remove-criterion': [{ ...CRITERIA, index: 0, label: 'a' }],
  'board.plan-criterion': [{ ...CRITERIA, index: 0, label: 'a', plan: null }],
  'board.add-criterion': [{ ...CRITERIA, label: 'Neu' }],
  'board.resolve-ticket': [CLOSABLE],
  'board.reopen-ticket': [{ ...CHANGED }],
  'board.archive-ticket': [{ ...CHANGED }],
  'board.restore-ticket': [{ ...CHANGED }],
  'board.add-reference': [{ ...CHANGED, path: 'README.md' }],
  'board.remove-reference': [{ ...CHANGED, path: 'README.md' }],
  'board.link-session': [{ ...CHANGED, session: 's1' }],
  'board.unlink-session': [{ ...CHANGED, sessions: ['s1'] }],
  'board.set-status': [{ ...CHANGED, status: 'wontfix' }],
  'board.create-feature': [{ feature: 'neu', title: 'Neu', description: 'Neu' }],
  'board.edit-feature': [{ feature: 'alpha', revision: '', title: 'Alpha', description: 'Neu' }],
  'board.assign-epic': [{ epic: 'welt', features: [{ feature: 'alpha', revision: '' }] }],
  'board.sunset-feature': [{ feature: 'alpha' }],
  'board.revive-feature': [{ feature: 'alpha' }],
  'board.link-feature-session': [{ feature: 'alpha', session: 's1' }],
  'board.unlink-feature-session': [{ feature: 'alpha', sessions: ['s1'] }],
  'board.link-epic-session': [{ epic: 'welt', session: 's1' }],
  'board.set-review-history': [{ enabled: true }],
  // Im Profil steht noch kein Eintrag: Das ist der Stand davor.
  'board.save-config': [{ config: { ...CONFIG, root: 'docs' }, revision: sha256OfText('null') }],
  'board.store-config-in-repo': [{}],
  'board.save-template': [{ id: 'neu', template: TEMPLATE }],
  'board.delete-template': [{ id: 'eigen', revision: sha256OfText(OWN_TEMPLATE) }],
  'board.seed-templates': [{}],
  'board.save-local-template': [{ id: 'neu', template: TEMPLATE }],
  'board.delete-local-template': [{ id: 'eigen', revision: 'a' }],
  'board.seed-local-templates': [{}],
  ...reviewWriteExamples(REVIEWED, U, CHANGED),
  ...eachOnce(decisionExamples(CHANGED)),
  'board.open-import-source': [{ source: SOURCE }],
  'board.survey-import': [{ source: SOURCE, fields: defaultImportFields }],
  'board.preview-import': [{ source: SOURCE, mapping: MAPPING }],
  'board.ticket-copy': [{ ticket: TICKET }],
  'board.show-ticket-copy': [{ ticket: TICKET, slot: 'p1' }],
  'workflows.list': [{}],
  'workflows.open': [{ file: WORKFLOWS.draft }, { file: WORKFLOWS.published }],
  'workflows.version': [{ id: WORKFLOWS.id, version: '1' }],
  'workflows.inspect': [{ text: WORKFLOWS.xml }],
  'workflows.export-file': [
    { file: WORKFLOWS.draft, revision: WORKFLOWS.revision, personal: false, format: 'markdown' }
  ],
  'workflows.skill-state': [{ id: WORKFLOWS.id, version: '1' }],
  'workflows.ask-assistant': [DRAFT_QUESTION],
  'workflows.create': [{ file: 'Neu.bpmn', definition: EMPTY }],
  'workflows.save': [{ ...WORKFLOW, definition: WORKFLOWS.definition }],
  'workflows.copy': [{ ...WORKFLOW, next: 'Kopie.bpmn', id: 'kopie' }],
  'workflows.rename': [{ ...WORKFLOW, next: 'Anders.bpmn' }],
  'workflows.archive': [{ ...WORKFLOW, archived: true }],
  'workflows.remove': [WORKFLOW],
  'workflows.publish': [{ ...WORKFLOW, version: '2' }],
  'workflows.restore': [{ ...VERSION, next: 'Wieder.bpmn', id: 'wieder' }],
  'workflows.import-draft': [{ text: WORKFLOWS.xml, file: 'Neu.bpmn', id: 'neu', mappings: [] }],
  ...eachOnce(skillExamples({ id: WORKFLOWS.id, version: '1' })),
  'workflows.list-runs': [{}],
  'workflows.show-run': [{ run: 'lauf' }],
  'workflows.list-triggers': [{}],
  'workflows.startable-agents': [{}],
  'workflows.effect-plan': [{ id: WORKFLOWS.id, version: '1', file: WORKFLOWS.published }],
  'workflows.run-basis': [{ runId: 'lauf', head: 'a'.repeat(40) }],
  'workflows.grant': [{ right: { kind: 'interceptor', runId: 'lauf', sequence: 1, interceptor: 'wache' } }],
  'workflows.revoke': [{ file: WORKFLOWS.published }],
  'workflows.save-secret': [{ name: 'registry', value: 'geheim' }],
  'workflows.activate': [{ plan: { id: 'review', version: '1', file: 'Review.bpmn', permissions: [] }, values: {} }],
  'workflows.request-grant': [{ id: 'review', version: '1', file: 'Review.bpmn', reason: 'Prüft den Fix.' }],
  'workflows.list-grant-requests': [{}],
  'workflows.withdraw-grant-request': [{ request: 'bitte' }],
  'workflows.pending-grant-requests': [{}],
  'workflows.decide-grant-request': [{ request: 'bitte', seen: 'a', decision: 'decline' }],
  'workflows.start': [{ id: 'review', version: '1', file: 'Review.bpmn', values: { go: true } }],
  'workflows.repeat': [
    { path: '.scratch/a/issues/01-a.md', hash: 'h', index: 0, head: 'a'.repeat(40), id: 'review', version: '1' }
  ],
  'workflows.test-service': [
    { id: 'review', version: '1', file: 'Review.bpmn', nodeId: 'eins', runId: 'probe', confirmed: true }
  ],
  'workflows.deactivate': [{ file: 'Review.bpmn' }],
  'workflows.catch-up': [{ file: 'Review.bpmn', next: 1, decision: 'latest' }],
  'workflows.pause': [{ runId: 'lauf', sequence: 1 }],
  'workflows.resume': [{ runId: 'lauf', sequence: 1 }],
  'workflows.stop': [{ runId: 'lauf', sequence: 1 }],
  'workflows.cancel': [{ runId: 'lauf', sequence: 1 }],
  'workflows.restart': [{ runId: 'lauf', sequence: 1 }],
  'workflows.fork': [{ runId: 'lauf', sequence: 1 }],
  'workflows.compensate': [{ runId: 'lauf', sequence: 1, targetId: 'zurueck' }],
  'workflows.answer': [{ runId: 'lauf', sequence: 1, invocationId: 1, questionId: 'frage', answer: 'accept' }],
  'workflows.retry': [{ runId: 'lauf', sequence: 1, invocationId: 1 }],
  'workflows.reconcile': [{ runId: 'lauf', sequence: 1, invocationId: 1, outcome: 'completed' }],
  'workflows.intercept': [{ runId: 'lauf', sequence: 1, skip: 'wache' }],
  'sessions.send': [{ session: 's1', prompt: 'Hallo' }],
  'sessions.steer': [{ session: 's1', prompt: 'Hallo' }],
  'sessions.interrupt': [{ session: 's1' }],
  'sessions.answer': [
    { session: 's1', runId: 'run', requestId: 'r', actionId: 'a', subject: 'Plan', decision: 'deny' }
  ],
  'providers.connection': [{ provider: 'codex' }],
  'providers.runtime': [{ provider: 'codex' }],
  'providers.capabilities': [{ provider: 'codex' }],
  'native.discover': [{ session: '11111111-1111-4111-8111-111111111111' }],
  'native.folder-files': [{ provider: 'codex' }],
  'native.folder-skills': [{ provider: 'codex' }],
  'native.folders': [{}],
  'sessions.list': [{}, { kind: 'terminal' }],
  'sessions.get': [{ session: 's1' }],
  'sessions.read': [{ session: 's1' }],
  'sessions.start': [{ kind: 'native', provider: 'codex', prompt: 'Hallo' }],
  'sessions.end': [{ session: 's1' }],
  'sessions.rename': [{ session: 's1', name: 'Plan' }],
  'access.journal': [{ limit: 5 }],
  'access.grant': [{ holder: { kind: 'client', clientId: 'codex' }, level: 'control', duration: '1h' }],
  'access.pre-grant': [{ holder: { kind: 'agent', agentId: 'minimap' }, level: 'control' }],
  'client-tokens.create': [{ name: 'Zweites' }],
  'client-tokens.revoke': [{ clientId: 'codex' }],
  'devices.set-rights': [{ device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', control: true }],
  'devices.revoke': [{ device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' }],
  'remote.projects': [{}],
  'remote.grants': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4' }],
  'remote.decide-grant': [
    {
      project: '72735b70-acda-4680-820c-de02ba3f46b4',
      request: 'bitte',
      seen: 'a',
      decision: 'decline',
      confirmed: true
    }
  ],
  'remote.checks': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4' }],
  'remote.check-content': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4', name: 'lint' }],
  'remote.check-document': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4', name: 'dod', commit: 'a'.repeat(40) }],
  'remote.save-check-group': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4', title: 'Kriterien', required: true }],
  'remote.order-check': [
    { project: '72735b70-acda-4680-820c-de02ba3f46b4', name: 'lint', version: '1', order: 'run', confirmed: true }
  ],
  'remote.access-requests': [{ project: '72735b70-acda-4680-820c-de02ba3f46b4' }],
  'remote.decide-access': [
    {
      project: '72735b70-acda-4680-820c-de02ba3f46b4',
      holder: { kind: 'client', clientId: 'codex-1' },
      since: 1,
      decision: 'decline',
      confirmed: true
    }
  ],
  'remote.arrange-pull': [
    {
      project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
      pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
      spot: { how: 'top' }
    }
  ],
  'remote.change-pull-check': [
    {
      project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
      order: {
        pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
        change: { kind: 'remove', name: 'lint', revision: 'r1' },
        confirmed: true
      }
    }
  ],
  'remote.link-pull-tickets': [
    {
      project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21',
      order: { pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', link: ['.scratch/a/issues/01-a.md'], unlink: [] }
    }
  ],
  'remote.rank-backlog': [
    { project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21', kind: 'epic', id: 'bau', spot: { how: 'top' }, revision: 'r1' }
  ],
  'remote.report-view': [{ shown: true, step: 1 }],
  'remote.mark-read': [{ session: 's1', sequence: 1 }],
  'remote.routines': [{ project: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21', action: { kind: 'list' } }],
  'remote.assign-agent': [{ session: 's1', more: [], agent: 'agent:design' }],
  'remote.answer-question': [
    { session: 's1', question: 'q1', answer: { version: 1, eventId: 'e1', action: 'decline' } }
  ],
  'remote.input': [{ session: 's1', kind: 'prompt', prompt: 'Test', sequence: 1 }],
  'devices.revoke-all': [{}],
  'devices.accept-certificate': [{ fingerprint: 'AB:'.repeat(31) + 'AB' }],
  'devices.activity': [{ id: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' }],
  ...eachOnce(feedbackExamples),
  'project-kit.status': [{}],
  'project-kit.preview': [{ action: 'write' }],
  'project-kit.write': [{ token: 'a'.repeat(64), replace: false }],
  'project-kit.remove': [{ token: 'a'.repeat(64), replace: false }]
}
/**
 * Die Workflow-Läufe, deren Dienst jeden Start annimmt: Hier zählt, dass jeder Zugang denselben Wert weitergibt. Was dabei
 * wirklich geschieht, prüfen `workflow-starts.test.ts` und seine Nachbarn.
 */
export function begunRuns(files: EnvironmentFiles): ReturnType<typeof runServiceOver> {
  const { workflowRuns } = runServiceOver(files)
  const begun = async () => ({ runId: 'lauf' })
  const done = async () => ({ ok: true as const })
  return {
    workflowRuns: {
      fromOpening: true,
      create(environment) {
        const shared = workflowRuns.create(environment)
        return {
          ...shared,
          for: (caller) => ({
            ...shared.for(caller),
            readRuns: async () => ({ runs: [finishedRun('lauf')], background: [] }),
            requests: {
              ...shared.for(caller).requests,
              ask: async () => ({ request: 'bitte' }),
              withdraw: () => ({ ok: true })
            },
            ...{ isOpen: () => true, start: begun, repeat: begun, testService: begun, catchUp: done, control: begun }
          })
        }
      }
    }
  }
}
