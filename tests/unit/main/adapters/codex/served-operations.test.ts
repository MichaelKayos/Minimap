/**
 * Codex fragt die Werkzeuge von `minimap` einmal je App Server und übergeht `list_changed` (gemessen mit 0.175.0,
 * agenten-zugriff/23, 27): Ändern sich die Operationen, startet der App Server vor der nächsten Nachricht neu und
 * setzt denselben Thread fort, nie während eines Turns. Dazu das Protokoll, wenn der Thread den Server nicht nennt,
 * und der Grund, wenn ein Eintrag des Projekts den Start verhindert.
 */
import { afterEach, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { createCodex } from '@src/main/adapters/codex/provider'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { fakeCodexBackend, FAKE_CODEX_MODEL, type FakeCodexOptions } from '@tests/fakes/codex-app-server'

const sessionId = 'cccccccc-4141-4141-8141-414141414141'
const cwd = 'C:/code'
const disposers: (() => void)[] = []
afterEach(() => disposers.splice(0).forEach((dispose) => dispose()))

function setup(options: FakeCodexOptions = {}) {
  const state = { operations: ['view.show'] }
  const missing = vi.fn()
  const minimap = { server: { command: 'minimap', args: [] }, variables: {}, missing }
  const fake = fakeCodexBackend({ minimap, operations: () => state.operations, ...options })
  const provider = createCodex(fake.backend)
  disposers.push(() => provider.dispose())
  const kinds: string[] = []
  const open = () =>
    provider.open(v.parse(nativeOpen, { sessionId, accountId: 'one', cwd }), (event) => kinds.push(event.kind))
  const turn = (runId: string) =>
    provider.start(
      v.parse(nativeStart, {
        ...{ sessionId, runId, prompt: 'Weiter', references: [] },
        config: { cwd, model: FAKE_CODEX_MODEL, profile: 'read-only', effort: 'low' }
      })
    )
  /** Beendet den laufenden Zug und wartet auf sein Ende. */
  async function finish() {
    const before = kinds.length
    fake.latest()!.complete()
    await vi.waitFor(() => expect(kinds.slice(before)).toContain('completed'))
  }
  const methods = () => fake.servers.map((server) => server.methods.filter((method) => /^(thread|turn)/.test(method)))
  return { state, fake, open, turn, finish, methods, missing }
}

it('startet mit geänderten Operationen vor der nächsten Nachricht neu und setzt denselben Thread fort', async () => {
  const { state, fake, open, turn, finish, methods } = setup()
  const opened = await open()
  await turn('eins')
  await finish()
  state.operations = ['view.show', 'interactions.create']
  expect(await turn('zwei')).toEqual({ value: true })
  expect(methods()).toEqual([
    ['thread/start', 'turn/start'],
    ['thread/resume', 'turn/start']
  ])
  expect(fake.servers[0]!.closed).toBe(true)
  const threadId = 'value' in opened ? opened.value.threadId : undefined
  expect(fake.latest()!.received.find(({ method }) => method === 'thread/resume')?.params).toMatchObject({ threadId })
})

it('bleibt bei gleichen Operationen im selben App Server', async () => {
  const { open, turn, finish, methods } = setup()
  await open()
  await turn('eins')
  await finish()
  await turn('zwei')
  expect(methods()).toEqual([['thread/start', 'turn/start', 'turn/start']])
})

it('startet nie während eines Turns neu', async () => {
  const { state, open, turn, fake } = setup()
  await open()
  await turn('eins')
  state.operations = []
  expect(await turn('zwei')).toEqual({ reason: 'busy' })
  expect(fake.servers).toHaveLength(1)
  expect(fake.latest()!.closed).toBe(false)
})

it('meldet das Fehlen von minimap im Thread, ohne das Öffnen aufzuhalten', async () => {
  const { open, missing } = setup({ ignoresServers: true })
  expect(await open()).toMatchObject({ value: { phase: 'free' } })
  await vi.waitFor(() => expect(missing).toHaveBeenCalledOnce())
  const present = setup()
  await present.open()
  await vi.waitFor(() => expect(present.fake.latest()!.methods).toContain('mcpServerStatus/list'))
  expect(present.missing).not.toHaveBeenCalled()
})

it('ein Eintrag minimap mit url im Projekt nennt seinen Grund', async () => {
  const threadError = 'failed to load configuration: url is not supported for stdio in `mcp_servers.minimap`'
  expect(await setup({ threadError }).open()).toEqual({ reason: 'server-conflict' })
  expect(await setup({ threadError: 'etwas anderes' }).open()).toEqual({ reason: 'failed' })
})
