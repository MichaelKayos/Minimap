/**
 * Dieselbe Antwort über alle Zugänge der Agenten-API (studio-ecs/35): Tor, CLI `minimap` und der Server `minimap` über
 * HTTP und stdio, mit echten Tokens, echtem Register und dem echten Katalog. `examples` verlangt je Operation des Kerns
 * eine Eingabe; eine neue ohne Beispiel scheitert beim Übersetzen. Die Operationen der Interaktionsseiten prüft ihre
 * Erweiterung selbst. Fenster gibt es nur, wo ein Test eines öffnet.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import {
  agentApiHandlers,
  createAccessRegister,
  createAgentApiGate,
  createClientTokens,
  createSessionTokens
} from '@src/main/agent-api'
import { createEcsModel } from '@src/main/studio'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { SESSION_AGENT_ID } from '@src/shared/agent-api/caller-tokens'
import { AGENT_API_VERSION, type OperationIdOf } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS, type KernelOperations } from '@src/shared/agent-api/kernel-operations'
import { absolutePath } from '@src/shared/brands'
import { recordMarking } from '@src/shared/studio/marking-replay'
import { memoryAppData } from '@tests/fakes/app-data'
import { oneProposal } from '@tests/fakes/autopilot-proposals'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'
import { fakeViewWindows } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { allRefuse, FACES, facesOver, flagsOf, refused, type Input } from '@tests/support/agent-api-faces'

type Id = OperationIdOf<KernelOperations>

const U = absolutePath('/u')
const TICKET = '.scratch/alpha/issues/01-a.md'
const probe = { top: 95, second: null, keyed: true }
const model = { id: 'studio:model' }
/** Eine aufgezeichnete Entscheidung, wie das Studio sie ausgibt. */
const recorded = recordMarking([95, 64, true], 30)
const record = 'value' in recorded ? recorded.value : ''
const examples: Record<Id, readonly [Input, ...Input[]]> = {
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
  'autopilots.withdraw': [{ proposal: 'vorschlag-1' }]
}
const cases = KERNEL_OPERATIONS.flatMap(({ id }) => examples[id].map((input) => [id, input] as const))

const ending: (() => unknown)[] = []
afterEach(async () => {
  for (const end of ending.splice(0).reverse()) await end()
})

/** Eine App mit dem Tor des Kerns und seinen vier Zugängen. */
async function setup() {
  const windows = fakeViewWindows()
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const sessions = createSessionTokens()
  const clients = createClientTokens({
    file: memoryClientTokenFile(),
    endAllOf: (holder) => access.endAllOf(holder),
    now: () => 1_000
  })
  await clients.load()
  const ecsModel = createEcsModel(memoryFiles({}), jsonStudio(memoryAppData().appData))
  const gate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      views: windows.views,
      capture: fakeWindowCapture({ 1: { width: 40, height: 20, scale: 1 } }).capture,
      ecsModel: () => ecsModel,
      autopilots: oneProposal('vorschlag-1'),
      steering: { steer: async () => 'shown' },
      files: memoryFiles({ 'README.md': 'a', [TICKET]: '# A' }),
      nameOf: () => 'Codex',
      now: () => new Date('2026-12-25T10:00:00Z')
    }),
    access
  })
  const { cli, facesOf } = await facesOver(gate, { sessions, clients }, U, ending)

  async function client(level?: GrantLevel) {
    const created = await clients.create('Codex', U)
    if ('reason' in created) throw new Error(created.reason)
    const { clientId } = created.entry
    if (level) access.grant({ kind: 'client', clientId }, U, level)
    return { clientId, token: created.token, faces: await facesOf({ clientToken: created.token }) }
  }

  const openWindow = () =>
    windows.views.changed(windows.open(1, U, { focused: true }), {
      subject: { kind: 'file', entry: 'README.md', line: 2 },
      included: true
    })
  return { access, cli, client, clients, ecsModel, facesOf, openWindow, sessions }
}

describe('Parität über Tor, CLI, HTTP-MCP und stdio-MCP', () => {
  it.each(cases)('%s %j: derselbe Wert für denselben Aufrufer', async (id, input) => {
    const answers = await Promise.all(
      FACES.map(async (face) => {
        // Je Zugang eine frische App: Auch eine schreibende Operation trifft überall denselben Stand.
        const app = await setup()
        app.openWindow()
        return (await app.client('control')).faces[face](id, input)
      })
    )
    expect(answers[0]).toMatchObject({ apiVersion: AGENT_API_VERSION, ok: true })
    for (const [at, face] of FACES.entries()) expect(answers[at], face).toEqual(answers[0])
  })

  it.each(cases)('%s %j: als JSON-Argument dieselbe Antwort wie mit Flags', async (id, input) => {
    const image = KERNEL_OPERATIONS.some((operation) => operation.id === id && operation.image)
    const fixed = [...(image ? ['--out', 'blick.png'] : []), '--json']
    const answers = await Promise.all(
      [flagsOf(input), [JSON.stringify(input)]].map(async (said) => {
        const app = await setup()
        app.openWindow()
        const { token } = await app.client('control')
        return app.cli([...id.split('.'), ...said, ...fixed], { MINIMAP_CLIENT_TOKEN: token })
      })
    )
    expect(answers[0]).toMatchObject({ exitCode: 0 })
    expect(answers[1]).toEqual(answers[0])
  })

  it.each(cases)('%s %j: ohne Zugriff überall sofort derselbe Grund, ohne ein Fenster', async (id, input) => {
    const app = await setup()
    await allRefuse((await app.client()).faces, id, input, 'access-pending')
  })

  it('eine Session von Minimap bekommt mit ihrem Token überall dieselben Werte', async () => {
    const app = await setup()
    const { token } = app.sessions.issue({ agentId: SESSION_AGENT_ID, environment: U, sessionId: sid('s1') })
    const faces = await app.facesOf({ agentToken: token })
    for (const id of ['ecs.list', 'ecs.simulate'] as const) {
      const input = examples[id][0]
      const first = await faces.gate(id, input)
      expect(first).toMatchObject({ ok: true })
      for (const face of FACES) expect(await faces[face](id, input), `${face} ${id}`).toEqual(first)
    }
    await allRefuse(faces, 'ecs.inspect', model, 'access-pending')
  })
})

describe('Rechte und Widerruf über alle Zugänge', () => {
  it('zwei Clients: „Ansicht“ und „Sehen“ ändern nichts, „Steuern“ ändert, und beide lesen danach dasselbe', async () => {
    const app = await setup()
    const viewer = await app.client('view')
    const reader = await app.client('see')
    const writer = await app.client('control')
    const order = { expected: null, gap: 32 }
    await allRefuse(viewer.faces, 'ecs.edit', order, 'access-pending')
    await allRefuse(viewer.faces, 'ecs.inspect', model, 'access-pending')
    await allRefuse(reader.faces, 'ecs.edit', order, 'access-pending')
    expect(await app.ecsModel.read(U)).toMatchObject({ expected: null })
    expect(await writer.faces.cli('ecs.edit', order)).toMatchObject({ ok: true, result: { changed: true } })
    await allRefuse(writer.faces, 'ecs.edit', order, 'revision-changed')
    for (const face of FACES) {
      const read = await reader.faces[face]('ecs.inspect', model)
      expect(read, face).toEqual(await writer.faces.gate('ecs.inspect', model))
      expect(read, face).toMatchObject({ result: { model: { copy: { gap: 32 } } } })
    }
  })

  it('Widerruf zwischen Abfrage und Aktion: offene Verbindungen bekommen no-caller, geschrieben wird nichts', async () => {
    const app = await setup()
    const { clientId, faces } = await app.client('control')
    const other = await app.client('see')
    for (const face of FACES) expect(await faces[face]('ecs.inspect', model), face).toMatchObject({ ok: true })
    await app.clients.revoke(clientId)
    await allRefuse(faces, 'ecs.edit', { expected: null, gap: 32 }, 'no-caller')
    await allRefuse(faces, 'ecs.list', {}, 'no-caller')
    expect(await app.ecsModel.read(U)).toMatchObject({ expected: null })
    expect(await other.faces.http('ecs.inspect', model)).toMatchObject({ ok: true })
  })

  it('endet die Session, antworten alle Zugänge ihres Tokens access-revoked', async () => {
    const app = await setup()
    const issued = app.sessions.issue({ agentId: SESSION_AGENT_ID, environment: U, sessionId: sid('s1') })
    const faces = await app.facesOf({ agentToken: issued.token })
    expect(await faces.stdio('ecs.list', {})).toMatchObject({ ok: true })
    issued.end()
    await allRefuse(faces, 'ecs.list', {}, 'access-revoked')
  })
})

describe('minimap ecs auf der Kommandozeile', () => {
  it('mit Token antwortet das Tor, auch ohne --json; Gründe mit Exitcode ihrer Klasse', async () => {
    const app = await setup()
    const { token } = await app.client()
    const env = { MINIMAP_CLIENT_TOKEN: token }
    expect(await app.cli(['ecs', 'inspect'], env)).toMatchObject({
      stdout: '',
      stderr: 'Zugriff angefragt (access-pending)\n',
      exitCode: 3
    })
    expect(await app.cli(['ecs', 'edit', '--json'], env)).toEqual({
      stdout: `${JSON.stringify(refused('invalid-input'))}\n`,
      stderr: '',
      exitCode: 2
    })
  })

  it('Flags fragen auch ohne Token das Tor', async () => {
    const app = await setup()
    expect(await app.cli(['ecs', 'inspect', '--id', 'studio:model', '--json'], {})).toEqual({
      stdout: `${JSON.stringify(refused('no-caller'))}\n`,
      stderr: '',
      exitCode: 3
    })
    expect((await app.cli(['ecs', 'edit', '--help'], {})).stdout).toContain('--expected <json> --gap <integer>')
  })

  it('ein JSON-Argument, explain und replay gehen durchs Tor: gleiche Rechte, gleiche Wirkung', async () => {
    const app = await setup()
    const viewer = { MINIMAP_CLIENT_TOKEN: (await app.client('view')).token }
    const writer = { MINIMAP_CLIENT_TOKEN: (await app.client('control')).token }
    const edit = ['ecs', 'edit', '{"expected":null,"gap":32}']
    for (const args of [
      ['ecs', 'list'],
      ['ecs', 'inspect', '{}'],
      ['ecs', 'explain', JSON.stringify(probe)],
      ['ecs', 'replay', JSON.stringify({ record })]
    ]) {
      expect(await app.cli(args, {}), args.join(' ')).toMatchObject({ stdout: '', exitCode: 3 })
    }
    expect(await app.cli(['ecs', 'explain', JSON.stringify(probe)], viewer)).toMatchObject({ exitCode: 0 })
    expect(await app.cli(edit, viewer)).toMatchObject({ stderr: 'Zugriff angefragt (access-pending)\n', exitCode: 3 })
    expect(await app.ecsModel.read(U)).toMatchObject({ expected: null })
    expect(await app.cli(edit, writer)).toMatchObject({ exitCode: 0 })
    expect(await app.ecsModel.read(U)).toMatchObject({ model: { copy: { gap: 32 } } })
    expect(await app.cli(edit, writer)).toMatchObject({ stderr: 'Konflikt (revision-changed)\n', exitCode: 6 })
  })

  it('eine Aufzeichnung, die nicht mehr stimmt, ist record-mismatch, Exitcode 1', async () => {
    const app = await setup()
    const { token } = await app.client('view')
    const changed = JSON.parse(record) as { expected: object }
    const other = JSON.stringify({ ...changed, expected: { rule: 'anders', decision: 'missing' } })
    const args = ['ecs', 'replay', JSON.stringify({ record: other }), '--json']
    expect(await app.cli(args, { MINIMAP_CLIENT_TOKEN: token })).toEqual({
      stdout: `${JSON.stringify(refused('record-mismatch'))}\n`,
      stderr: '',
      exitCode: 1
    })
  })
})
