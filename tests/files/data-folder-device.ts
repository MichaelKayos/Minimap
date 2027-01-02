import { expect } from 'vitest'
import type { AgentApiGate, AgentApiHandlerParts } from '../../src/main/agent-api'
import type { AbsolutePath } from '../../src/shared/brands'
import { firstOf } from '../support/stream-reader'

export const probeDevices = {
  recognize: (token: string) => (token === 'probe' ? { id: 'A', control: true, start: true } : undefined),
  onChange: () => () => {}
}

const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21'

/** Geräteoperationen brauchen die Kopplung, sonst erreicht die Probe den Handler nicht.
 * Anstelle eines Fensters liefern die Ports ein offenes Projekt mit einem beschreibbaren Terminal. */
function paired(gate: AgentApiGate, environment: AbsolutePath) {
  return gate.forDevice('probe', {
    session: (id) => (id === 's1' ? environment : undefined),
    project: (id) => (id === PROJECT ? environment : undefined),
    projects: () => [{ id: PROJECT, name: 'Probe' }],
    hasWindow: (root) => root === environment,
    seen: () => true,
    routines: async () => ({ rows: [] }),
    assign: async () => ({}),
    answer: async ({ question }) => ({
      taken: true,
      question: {
        ...{ id: question, version: 1, title: 'Probe', state: 'declined', blocking: true, askedAt: 0 },
        kind: 'choice',
        options: []
      }
    }),
    pulls: {
      list: async () => ({ rows: [], branches: [], projects: [] }),
      inspect: async () => undefined,
      arrange: async () => ({}),
      recordOf: async () => undefined,
      renew: () => {},
      rank: async () => ({ revision: 'r2' })
    },
    terminal: () => ({
      screen: () => ({
        snapshot: async () => ({
          seq: 1,
          value: {
            sequence: 1,
            status: 'free',
            writable: true,
            turns: [],
            terminal: { lines: ['Test'], row: 0, column: 0, interactive: true }
          }
        }),
        subscribe: () => ({ dispose() {} })
      }),
      send: async () => ({ value: true }),
      act: async () => ({ value: true })
    })
  })
}

/** Ein Projekt ohne Checks und ohne Bitten um Zugriff. */
export const deviceParts: Pick<AgentApiHandlerParts, 'granting' | 'projectChecks'> = {
  granting: {
    list: () => ({ grants: [], requests: [] }),
    grant: () => ({ reason: 'no-request' }),
    preGrant: () => ({ ok: true }),
    decline: () => {}
  },
  projectChecks: () =>
    ({
      overview: async () => ({ value: { checks: [], groups: [], broken: [] } }),
      document: async () => ({ reason: 'gone' }),
      saveGroup: async () => ({ reason: 'gone' })
    }) as never
}

const ABSENT = [
  ...['remote.check-content', 'remote.check-document', 'remote.order-check'],
  ...['remote.save-check-group', 'remote.change-pull-check', 'remote.link-pull-tickets', 'remote.decide-access']
]

export async function deviceAnswer(
  gate: AgentApiGate,
  environment: AbsolutePath,
  operation: string,
  input: unknown,
  stream: boolean
) {
  const device = paired(gate, environment)
  const reply = stream
    ? await firstOf((signal) => device.subscribe(operation, input, { signal }))
    : await device.call(operation, input)
  // Ohne offene Bitte endet die Entscheidung erst im Dienst; bis dorthin soll die Probe.
  if (operation === 'remote.decide-grant') expect(reply).toEqual({ reason: 'not-found' })
  // Ebenso ohne den Check und ohne die Bitte.
  else if (ABSENT.includes(operation)) expect(reply).toEqual({ reason: 'gone' })
  else expect(reply).toHaveProperty(stream ? 'snapshot' : 'ok')
  return reply
}

export function deviceRows<T>(none: (input?: unknown) => T) {
  return {
    'devices.set-rights': none({ device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', control: true }),
    'devices.activity': none({ id: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' }),
    'devices.revoke': none({ device: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60' }),
    'remote.projects': none({}),
    'remote.grants': none({ project: PROJECT }),
    'remote.decide-grant': none({
      project: PROJECT,
      request: 'bitte',
      seen: 'a',
      decision: 'decline',
      confirmed: true
    }),
    'remote.checks': none({ project: PROJECT }),
    'remote.check-content': none({ project: PROJECT, name: 'lint' }),
    'remote.check-document': none({ project: PROJECT, name: 'lint', commit: 'a'.repeat(40) }),
    'remote.save-check-group': none({ project: PROJECT, title: 'Kriterien', required: true }),
    'remote.order-check': none({ project: PROJECT, name: 'lint', version: '1', order: 'run', confirmed: true }),
    'remote.access-requests': none({ project: PROJECT }),
    'remote.decide-access': none({
      project: PROJECT,
      holder: { kind: 'client', clientId: 'codex-1' },
      since: 1,
      decision: 'decline',
      confirmed: true
    }),
    'remote.arrange-pull': none({
      project: PROJECT,
      pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
      spot: { how: 'top' }
    }),
    'remote.change-pull-check': none({
      project: PROJECT,
      order: {
        pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60',
        change: { kind: 'remove', name: 'lint', revision: 'r1' },
        confirmed: true
      }
    }),
    'remote.link-pull-tickets': none({
      project: PROJECT,
      order: { pull: '0b7a1f52-6f0c-4b7e-9a55-3f1d2c4e5a60', link: ['.scratch/a/issues/01-a.md'], unlink: [] }
    }),
    'remote.rank-backlog#epic': none({
      project: PROJECT,
      kind: 'epic',
      id: 'bau',
      spot: { how: 'top' },
      revision: 'r1'
    }),
    'remote.rank-backlog#feature': none({
      project: PROJECT,
      kind: 'feature',
      id: 'suche',
      spot: { how: 'top' },
      revision: 'r1'
    }),
    'remote.report-view': none({ shown: true, step: 1 }),
    'remote.mark-read': none({ session: 's1', sequence: 1 }),
    'remote.routines': none({ project: PROJECT, action: { kind: 'list' } }),
    'remote.assign-agent': none({ session: 's1', more: [], agent: 'agent:design' }),
    'remote.answer-question': none({
      session: 's1',
      question: 'q1',
      answer: { version: 1, eventId: 'e1', action: 'decline' }
    }),
    'remote.screen': none({ session: 's1' }),
    'remote.input#prompt': none({ session: 's1', kind: 'prompt', prompt: 'Test', sequence: 1 }),
    'remote.input#key': none({ session: 's1', kind: 'key', key: 'enter', sequence: 1 }),
    'remote.input#text': none({ session: 's1', kind: 'text', text: 'Test', sequence: 1 }),
    'devices.revoke-all': none(),
    'devices.accept-certificate': none({ fingerprint: 'AB:'.repeat(31) + 'AB' })
  }
}
