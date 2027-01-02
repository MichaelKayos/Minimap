/**
 * Dieselbe Antwort über alle Zugänge der Agenten-API (studio-ecs/35): Tor, CLI `minimap` und der Server `minimap` über
 * HTTP und stdio, mit echten Tokens, echtem Register und dem echten Katalog. `examples` (`face-examples.testutil.ts`) verlangt je Operation des Kerns
 * eine Eingabe; eine neue ohne Beispiel scheitert beim Übersetzen. Die Operationen der Interaktionsseiten prüft ihre
 * Erweiterung selbst. Fenster gibt es nur, wo ein Test eines öffnet.
 */
import { readingOver, fieldShowing, fileServicesOver } from '@tests/fakes/file-reading'
import { CREDENTIAL_FILES } from '@src/shared/credential-files'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { join } from 'node:path'
import { realPlaces } from '@src/main/adapters/node-files/real-places'
import { pathPlatform } from '@src/main/adapters/platform'
import { createDataFolder } from '@src/main/data-folder'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import {
  agentApiHandlers,
  createAccessRegister,
  createAgentApiGate,
  createClientTokens,
  createSessionTokens,
  type AgentApiGate
} from '@src/main/agent-api'
import { createEcsModel } from '@src/main/studio'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { SESSION_AGENT_ID } from '@src/shared/agent-api/caller-tokens'
import { AGENT_API_VERSION, findOperation, traitsOf } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { draftReply, fakeAssistant } from '@tests/fakes/assistant-runtime'
import { withoutWorktrees } from '@tests/support/reviewed-ticket'
import { boardParts, boardServicesOver, servicesOf } from '@tests/fakes/agent-board'
import { kitService } from '@tests/fakes/project-kit'
import { memoryAppData } from '@tests/fakes/app-data'
import { oneProposal } from '@tests/fakes/autopilot-proposals'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { windowlessCore } from '@tests/fakes/core-status'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryMarkdownSource } from '@tests/fakes/markdown-source'
import { memoryFiles } from '@tests/fakes/memory-files'
import { noChats } from '@tests/fakes/own-chat'
import { sessionReaders } from '@tests/fakes/session-readers'
import { FINISHED_FILES, prepareReviewWrites } from '@tests/support/review-write-examples'
import { sid } from '@tests/fakes/session-id'
import { clearShownFiles } from '@tests/support/window-glance'
import { fakeViewWindows } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { allRefuse, FACES, facesOfOperation, facesOver, flagsOf, refused } from '@tests/support/agent-api-faces'
import {
  type Id,
  CALLS,
  U,
  TICKET,
  REVIEWED,
  REQUIREMENTS,
  WORKFLOWS,
  PNG,
  OPEN,
  DONE,
  CRITERIA,
  CLOSABLE,
  OWN_TEMPLATE,
  probe,
  model,
  record,
  examples,
  begunRuns
} from './face-examples.testutil'

// Die Kennung eines Belegs und das Token einer Abnahme sind zufällig; für zwei gleiche Antworten sind sie hier fest.
vi.mock('node:crypto', async (original) => ({
  ...(await original<object>()),
  randomUUID: () => '4b1d5f0e-3c1a-4d52-9d3e-0a6f2f6f9f77'
}))

/** Ein Feld, das die Kopie jedes Tickets schon zeigt (workflow-board/83). */
const shownCopy = { included: true, copyOf: () => U, begin: () => () => true, show: () => {}, showAgain: () => {} }
/** Ohne die Operationen nur für eigene Läufe: Ein Client-Token bekommt sie nie, auch nicht mit „Steuern“. */
const OPEN_CALLS = CALLS.filter((operation) => !('callers' in operation) || operation.callers !== 'own-runs')
const cases = OPEN_CALLS.flatMap(({ id }) => examples[id].map((input) => [id, input] as const))
/** Nur für den Menschen (agenten-zugriff/44): Über diese Zugänge antwortet sie nie mit einem Wert. */
const forHumans = (id: Id): boolean => CALLS.some((operation) => operation.id === id && traitsOf(operation).humanOnly)
const forDevices = (id: Id) => findOperation(CALLS, id)?.callers === 'device'
const answered = cases.filter(([id]) => !forHumans(id) && !forDevices(id))

const ending: (() => unknown)[] = []
// Der Auftrag von jetzt nennt seine Zeit; für zwei gleiche Antworten steht die Uhr.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: 1_000 }))
afterEach(async () => {
  for (const end of ending.splice(0).reverse()) await end()
  vi.useRealTimers()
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
  const files = memoryFiles({
    ...{
      'README.md': 'a',
      [TICKET]: '# A',
      [CRITERIA.ticket]: OPEN,
      [CLOSABLE.ticket]: DONE,
      ...FINISHED_FILES,
      '.scratch/alpha/issues/assets/01-a-1.png': PNG,
      '.minimap/templates/eigen.md': OWN_TEMPLATE
    },
    ...REVIEWED.files,
    ...WORKFLOWS.files
  })
  Object.assign(files, { writing: () => ({ busy: false, stamp: 0 }) })
  const board = boardParts(files, [], [])
  REVIEWED.save(board.reviewProfile, U)
  const services = servicesOf(
    {
      ...boardServicesOver({
        ...board,
        review: withoutWorktrees(),
        assistant: fakeAssistant(draftReply()).runtime,
        markdownSource: memoryMarkdownSource(REQUIREMENTS)
      }),
      ...begunRuns(files),
      ...fileServicesOver(files),
      projectKit: kitService(files)
    },
    () => [U]
  )
  ending.push(() => services.dispose())
  await prepareReviewWrites(REVIEWED, board.reviewProfile, services, U)
  const openFolder = createDataFolder({
    credentialFiles: () => CREDENTIAL_FILES,
    ...{ places: realPlaces, platform: pathPlatform, personalFiles: [] },
    ...{ folder: import.meta.dirname, sandboxes: join(import.meta.dirname, 'Sandboxes') }
  })
  const readers = sessionReaders(U)
  const gate: AgentApiGate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      // Eine Dateifreigabe beantwortet ein Client nur, wenn die Regel des Datenordners den Pfad offen lässt.
      sessionReaders: { ...readers, files: { ...files, dataFolder: openFolder } },
      views: windows.views,
      shownFiles: clearShownFiles(windows.views),
      capture: fakeWindowCapture({ 1: { width: 40, height: 20, scale: 1 } }).capture,
      ecsModel: () => ecsModel,
      chats: noChats,
      autopilots: oneProposal('vorschlag-1'),
      core: windowlessCore(() => access.current()),
      catalog: { available: (caller) => gate.available(caller) },
      steering: { steer: async () => 'shown' },
      files,
      services,
      fileReading: readingOver(files, PNG),
      previewFields: fieldShowing(TICKET),
      ticketCopies: { field: () => shownCopy },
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
    readers.register.markWriter(sid('s1'), { fence: 1, writer: { fence: 1, by: 'client:' + clientId } })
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
  it('plugins.list gibt über CLI und call-operation denselben Projektstand ohne Fenster aus', async () => {
    const app = await setup()
    const { faces } = await app.client('see')
    const request = { operation: 'plugins.list', input: {} }
    const answer = await faces.cli(request.operation, request.input)
    expect(answer).toEqual({
      apiVersion: AGENT_API_VERSION,
      ok: true,
      result: { plugins: [{ id: 'probe', scope: 'project', lifecycle: 'ready' }] }
    })
    for (const face of [faces.http, faces.stdio]) {
      expect(await face('call-operation', request)).toEqual(answer)
      expect(await face('call-operation', { ...request, input: { folder: '/fremd' } })).toMatchObject({
        ok: false,
        reason: 'invalid-input'
      })
    }
  })

  it.each(answered)('%s %j: derselbe Wert für denselben Aufrufer', async (id, input) => {
    const answers = await Promise.all(
      facesOfOperation(id).map(async (face) => {
        // Je Zugang eine frische App: Auch eine schreibende Operation trifft überall denselben Stand.
        const app = await setup()
        app.openWindow()
        return (await app.client('control')).faces[face](id, input)
      })
    )
    expect(answers[0]).toMatchObject({ apiVersion: AGENT_API_VERSION, ok: true })
    for (const [at, face] of facesOfOperation(id).entries()) expect(answers[at], face).toEqual(answers[0])
  })

  it.each(answered)('%s %j: als JSON-Argument dieselbe Antwort wie mit Flags', async (id, input) => {
    const image = CALLS.some((operation) => operation.id === id && operation.image)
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
    const quiet = forDevices(id) || findOperation(CALLS, id)?.asksForAccess === false ? 'no-access' : 'access-pending'
    await allRefuse((await app.client()).faces, id, input, forHumans(id) ? 'human-only' : quiet)
  })

  it.each(cases.filter(([id]) => forDevices(id)))(
    '%s bleibt auch mit Steuern einem Gerät vorbehalten',
    async (id, input) => {
      const app = await setup()
      await allRefuse((await app.client('control')).faces, id, input, 'no-access')
      expect(app.access.overview(U).requests).toEqual([])
    }
  )

  it.each(cases.filter(([id]) => forHumans(id)))(
    '%s %j: nur der Mensch, überall human-only mit jeder Stufe',
    async (id, input) => {
      const app = await setup()
      for (const level of ['view', 'see', 'control'] as const)
        await allRefuse((await app.client(level)).faces, id, input, 'human-only')
      expect(app.access.overview(U).requests).toEqual([])
    }
  )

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

  it('minimap token gibt es nur als Rahmen der Tür: Über Tor, HTTP und stdio ist er keine Operation (agenten-zugriff/35)', async () => {
    const app = await setup()
    const { clientId, faces } = await app.client('control')
    const inputs = {
      'token.create': { name: 'Zweites', folder: U },
      'token.list': {},
      'token.revoke': { client: clientId },
      'token.grant': { client: clientId }
    }
    for (const [id, input] of Object.entries(inputs))
      for (const face of ['gate', 'http', 'stdio'] as const)
        expect(await faces[face](id, input), `${face} ${id}`).toEqual(refused('unknown-operation'))
    expect(app.clients.list().map((entry) => entry.clientId)).toEqual([clientId])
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
      stderr:
        'Zugriff angefragt: im Terminal von „minimap serve“ antworten oder Projekt in Minimap öffnen und dort unter „Zugriff erteilen“ antworten (access-pending)\n',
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
    expect(await app.cli(edit, viewer)).toMatchObject({
      stderr:
        'Zugriff angefragt: im Terminal von „minimap serve“ antworten oder Projekt in Minimap öffnen und dort unter „Zugriff erteilen“ antworten (access-pending)\n',
      exitCode: 3
    })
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
