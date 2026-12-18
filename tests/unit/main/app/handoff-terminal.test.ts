import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { handoffDraft, handoffRequest } from '@src/shared/sessions/native-handoff'
import { chatTerminal } from '@src/main/ipc/routes/handoff-terminal'
import { dependencies, folder, releaseNewSessionsOf, pageId } from '@tests/unit/main/sessions/new-session-fakes'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSessionOwnership } from '@src/main/providers'
import { appProviders, registeredChat } from '@src/main/app/provider-registry'
import { createNativeSessions, createHandoffs } from '@src/main/sessions'
import { parts } from '@tests/unit/main/app/compose-fakes'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createTerminals } from '@src/main/terminal'
import { command, environment, files } from '../ipc/routes/shell-environment'
import { absolutePath } from '@src/shared/brands'
import { pendingBackground } from '@src/main/sessions/background-writer'
import { Failed } from '@src/shared/failure'
import { createNativeFolders } from '@src/main/git/native-folders'
import { pathPlatformFor } from '@src/shared/path-containment'
import type { NewSessionDependencies } from '@src/main/sessions'

function launch(options?: Partial<NewSessionDependencies>) {
  const owner = fakePage(pageId())
  const ptys = fakePtyPort()
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    attachSession: vi.fn(),
    pty: ptys.port,
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const provider = fakeNativeProvider('complete', 'codex')
  const claude = fakeNativeProvider('complete', 'claude')
  const active = vi.fn((_id: string) => true)
  const providers = appProviders(
    parts().logged().agentProvider,
    provider,
    () => ({ state: 'ok' }),
    active,
    {
      strategy: 'direct',
      availability: async () => ({ value: { models: [] } }),
      launch: async (_cwd, _, prompt) => ({
        value: { file: 'test.exe', args: ['--', prompt ?? ''], env: {}, startMarker: null }
      })
    },
    claude
  )
  const run = vi.fn().mockResolvedValue({ stdout: 'backgrounded · c0ffee12', stderr: '', exitCode: 0 })
  const base = dependencies(run, async () => sid('c0ffee12-aaaa-4bbb-8ccc-123456789012'))
  const linked = absolutePath('D:\\feature')
  const claimWriter = vi.fn()
  const start = chatTerminal(
    { ...base, terminalAllowed: () => true, ...options },
    {
      platform: { shellTerminal: () => command },
      terminals,
      registry: { environmentOf: () => ({ ...environment, path: folder }) },
      files,
      worktrees: {
        reserveShellFolder: () => ({ dispose() {} }),
        reserveWorktreeShell: vi.fn(),
        rootsOf: () => [linked],
        noteUsed: vi.fn()
      },
      pathPlatform: 'win32',
      scopeOf: scopes.scopeOf,
      direct: {
        providers,
        ownership: createSessionOwnership(),
        policy: { allows: () => true },
        nativeSessions: { claimWriter }
      }
    }
  )(owner)
  const input = (providerId: string) =>
    parse(handoffRequest, {
      id: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
      sequence: 0,
      name: 'Übergeben',
      text: 'Nutze {{branch}}',
      files: ['README.md'],
      folder: { key: 'root', path: folder },
      kind: 'terminal',
      providerId,
      confirmed: true
    })
  return {
    run,
    provider,
    claude,
    active,
    providers,
    claimWriter,
    start,
    input,
    ptys,
    linked,
    close() {
      releaseNewSessionsOf(owner)
      scopes.endScopeOf(owner)
    }
  }
}
async function prepare(kind: 'terminal' | 'native', id: string) {
  const world = launch()
  const { providers, provider, claude, start, input } = world
  const chat = registeredChat(providers, provider.id, () => true)
  const folders = fakeNativeFolders()
  const data = nativeAppData()
  const registry = () =>
    createNativeSessions(data, chat.provider, folders, undefined, chat.allows, undefined, chat.others)
  const sessions = registry()
  const handoffs = createHandoffs(sessions)
  const opened = await sessions.open(folder)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const source = sessions.find(folder, sessionId)
  if ('reason' in source) throw Error(source.reason)
  const { confirmed: _confirmed, ...fields } = input(id)
  const draft = parse(handoffDraft, { ...fields, kind, sessionId })
  const request = parse(handoffRequest, { ...draft, confirmed: true, ...(kind === 'native' && { accountId: 'local' }) })
  const dispose = vi.fn()
  const claim = vi.spyOn(sessions, 'claimFolder').mockResolvedValue({ value: { key: 'root', path: folder, dispose } })
  const list = vi.spyOn(sessions, 'folders')
  const accept = claude.open
  const open = vi.spyOn(claude, 'open')
  const model = vi.spyOn(claude, 'start')
  const alive = vi.fn(() => true)
  expect(await handoffs.remember(source.value, draft, alive)).toEqual({ value: true })
  expect(claim).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
  expect(world.run).not.toHaveBeenCalled()
  expect(world.ptys.spawned).toHaveLength(0)
  return {
    ...world,
    accept,
    reopen() {
      const restored = registry()
      const found = restored.find(folder, sessionId)
      if ('reason' in found) throw Error(found.reason)
      const transfers = createHandoffs(restored)
      return {
        info: transfers.info(found.value),
        retry: () => transfers.send(found.value, request, alive, start)
      }
    },
    send: () => handoffs.send(source.value, request, alive, start),
    claim,
    dispose,
    open,
    model,
    alive,
    list
  }
}

it.each(['claude', 'codex'])(
  'startet über das App-Register erst nach Bestätigung genau ein Terminal (%s)',
  async (id) => {
    const { send, run, ptys, claim, claimWriter, dispose, close } = await prepare('terminal', id)
    try {
      const first = send()
      expect(await send()).toEqual({ reason: 'busy' })
      expect(await first).toHaveProperty('value.kind', 'terminal')
      expect(await send()).toEqual({ reason: 'invalid-input' })
      expect(claim).toHaveBeenCalledExactlyOnceWith(folder, 'root', true, expect.any(Object))
      expect(claimWriter).not.toHaveBeenCalled()
      expect(run).toHaveBeenCalledTimes(id === 'claude' ? 1 : 0)
      expect(ptys.spawned).toHaveLength(id === 'codex' ? 1 : 0)
      if (id === 'codex') {
        expect(dispose).not.toHaveBeenCalled()
        expect(claim.mock.calls[0]?.[3]?.canShare?.()).toBe(true)
        ptys.last().exit()
        expect(claim.mock.calls[0]?.[3]?.canShare?.()).toBe(false)
      }
      expect(dispose).toHaveBeenCalledOnce()
    } finally {
      close()
    }
  }
)

it('öffnet über dasselbe Register nur einen Chatentwurf ohne Modellauftrag', async () => {
  const { send, open, model, dispose, close } = await prepare('native', 'claude')
  try {
    expect(await send()).toHaveProperty('value.kind', 'native')
    expect(await send()).toEqual({ reason: 'invalid-input' })
    expect(open).toHaveBeenCalledOnce()
    expect(model).not.toHaveBeenCalled()
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it.each(['Ausnahme', 'Fristablauf'])(
  'sperrt den erneuten Chatstart nach verlorener Bestätigung auch nach Neustart (%s)',
  async (mode) => {
    const { send, open, accept, reopen, close } = await prepare('native', 'claude')
    try {
      let accepted = false
      open.mockImplementationOnce(async (input, emit) => {
        accepted = 'value' in (await accept(input, emit))
        if (mode === 'Ausnahme') throw new Error('Bestätigung verloren')
        return { reason: 'timeout' as const }
      })
      expect(await send()).toEqual({ reason: 'unclear' })
      expect(accepted).toBe(true)
      const restored = reopen()
      expect(restored.info).toHaveProperty('value.pending.unclear', true)
      expect(await send()).toEqual({ reason: 'unclear' })
      expect(await restored.retry()).toEqual({ reason: 'unclear' })
      expect(open).toHaveBeenCalledOnce()
    } finally {
      close()
    }
  }
)

it('gibt eine ausdrücklich abgelehnte Übergabe für eine neue Bestätigung frei', async () => {
  const { send, open, reopen, close } = await prepare('native', 'claude')
  try {
    open.mockResolvedValueOnce({ reason: 'permission-required' })
    expect(await send()).toEqual({ reason: 'permission-required' })
    const restored = reopen()
    expect(restored.info).toHaveProperty('value.pending.unclear', false)
    expect(await restored.retry()).toHaveProperty('value.kind', 'native')
    expect(open).toHaveBeenCalledTimes(2)
  } finally {
    close()
  }
})

it.each([
  ['native', 'claude'],
  ['terminal', 'codex'],
  ['terminal', 'claude']
] as const)('prüft den Ordner unmittelbar vor der Wirkung erneut (%s, %s)', async (kind, id) => {
  const { send, list, open, run, ptys, dispose, close } = await prepare(kind, id)
  try {
    list.mockResolvedValueOnce({ value: [{ key: 'root', path: folder, busy: true }] }).mockResolvedValue({ value: [] })
    expect(await send()).toEqual({ reason: 'permission-required' })
    expect(run).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
    expect(ptys.spawned).toHaveLength(0)
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it('gibt nach gescheiterter Befehlsauflösung die Reservierung einmal frei', async () => {
  const { send, providers, dispose, close, ptys } = await prepare('terminal', 'codex')
  try {
    const direct = providers.resolve('codex')?.terminal
    if (direct?.strategy !== 'direct') throw new Error('Direktes Terminal fehlt')
    vi.spyOn(direct, 'launch').mockResolvedValue({ reason: 'unavailable' })
    expect(await send()).toEqual({ reason: 'unavailable' })
    expect(ptys.spawned).toHaveLength(0)
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it('hält einen Abbruch nach der PTY-Übernahme für unklar und startet nicht doppelt', async () => {
  const { send, dispose, close, ptys } = await prepare('terminal', 'codex')
  try {
    const spawn = vi.spyOn(ptys.port, 'spawn').mockImplementation(() => {
      throw new Error('Verbindung verloren')
    })
    expect(await send()).toEqual({ reason: 'unclear' })
    expect(await send()).toEqual({ reason: 'unclear' })
    expect(spawn).toHaveBeenCalledOnce()
    expect(dispose).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it.each(['Quelle', 'Ziel', 'Konto', 'Ordner', 'Fenster'])(
  'verweigert den bestätigten Start bei geänderter Bindung (%s)',
  async (cause) => {
    const { send, run, active, provider, list, alive, close } = await prepare('terminal', 'claude')
    try {
      if (cause === 'Quelle') active.mockImplementation((id) => id !== 'codex')
      if (cause === 'Ziel') active.mockImplementation((id) => id !== 'claude')
      if (cause === 'Konto') await provider.signOut()
      if (cause === 'Ordner') list.mockResolvedValue({ value: [{ key: 'neu', path: folder, busy: false }] })
      if (cause === 'Fenster') alive.mockReturnValue(false)
      expect(await send()).toEqual({ reason: 'permission-required' })
      expect(run).not.toHaveBeenCalled()
    } finally {
      close()
    }
  }
)

it('gibt eine Übergabe bei bestätigtem Ausfall vor Prozessstart frei', async () => {
  const holdBackground = vi.fn()
  const { run, start, input, close } = launch({ holdBackground })
  const dispose = vi.fn()
  run.mockRejectedValueOnce(new Failed('not-started', 'Nicht gestartet'))
  try {
    expect(
      await start(
        folder,
        folder,
        input('claude'),
        () => true,
        () => ({ dispose }),
        async () => true
      )
    ).toEqual({ reason: 'unavailable' })
    expect(holdBackground).not.toHaveBeenCalled()
    expect(dispose).toHaveBeenCalledOnce()
    expect(run).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it('hält die Arbeitskopie nach bestätigtem CLI-Start ohne volle Session-ID bis zum belegten Ende', async () => {
  const background = pendingBackground(pathPlatformFor(process.platform))
  const hold = vi.fn(background.hold)
  const { run, start, input, close } = launch({ holdBackground: hold, sessionIdOf: async () => undefined })
  const dispose = vi.fn()
  const folders = createNativeFolders({
    platform: pathPlatformFor(process.platform),
    realPath: async (path) => path,
    directoryId: async () => 'A',
    linked: async () => [],
    occupied: async () => () => false,
    reserve: () => ({ dispose })
  })
  const first = await folders.claim(folder, undefined, true)
  if ('reason' in first) throw Error(first.reason)
  const next = () => folders.claimWriter(folder, folder, { kind: 'workflow' })
  try {
    const stale = background.begin()
    const result = await start(
      folder,
      folder,
      input('claude'),
      () => true,
      () => first.value,
      async () => true
    )
    expect(result).toEqual({ reason: 'unclear' })
    expect(hold).toHaveBeenCalledOnce()
    const { attachId } = hold.mock.calls[0]![0]
    const stopped = async () => [{ sessionId: sid('job'), attachId, cwd: folder, kind: 'background', state: 'stopped' }]
    await stale(new Map(), stopped)
    await background.begin()(new Map(), async () => [])
    await background.begin()(new Map(), async () => {
      throw Error('nicht lesbar')
    })
    expect(dispose).not.toHaveBeenCalled()
    expect(await next()).toEqual({ reason: 'busy' })
    await background.begin()(new Map(), stopped)
    expect(dispose).toHaveBeenCalledOnce()
    expect(await next()).toHaveProperty('value')
    expect(run).toHaveBeenCalledOnce()
  } finally {
    close()
  }
})

it.each(['Ausgabe fehlt', 'Kanal verloren'])(
  'hält eine Übergabe ohne kurze ID auch bei fremden Endmeldungen (%s)',
  async (scenario) => {
    const pending = pendingBackground(pathPlatformFor(process.platform))
    const holdBackground = vi.fn(pending.hold)
    const { run, start, input, close } = launch({ holdBackground })
    const dispose = vi.fn()
    if (scenario === 'Ausgabe fehlt') run.mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
    else run.mockRejectedValueOnce(Error('Verbindung weg'))
    try {
      const reply = await start(
        folder,
        folder,
        input('claude'),
        () => true,
        () => ({ dispose }),
        async () => true
      )
      expect(reply).toEqual({ reason: 'unclear' })
      expect(holdBackground).toHaveBeenCalledOnce()
      await pending.begin()(new Map(), async () => [
        { sessionId: sid('fremd'), cwd: folder, kind: 'background', state: 'stopped' }
      ])
      expect(dispose).not.toHaveBeenCalled()
      expect(run).toHaveBeenCalledOnce()
    } finally {
      close()
    }
  }
)

it('startet eine getrennte Claude-CLI mit manueller Freigabe und unverändertem Text', async () => {
  const { run, start, input, close } = launch()
  try {
    expect(
      await start(
        folder,
        folder,
        input('claude'),
        () => false,
        vi.fn(),
        async () => true
      )
    ).toHaveProperty('reason', 'permission-required')
    expect(
      await start(
        folder,
        folder,
        input('claude'),
        () => true,
        () => ({ dispose: vi.fn() }),
        async () => false
      )
    ).toHaveProperty('reason', 'permission-required')
    expect(run).not.toHaveBeenCalled()
    const result = await start(
      folder,
      folder,
      input('claude'),
      () => true,
      () => ({ dispose: vi.fn() }),
      async () => true
    )
    expect(result).toHaveProperty('value', 'c0ffee12-aaaa-4bbb-8ccc-123456789012')
    expect(run.mock.calls[0]?.[0]).toEqual(
      expect.arrayContaining(['--permission-mode=manual', 'Nutze {{branch}}\n@README.md'])
    )
  } finally {
    close()
  }
})
it('öffnet die direkte CLI in der gewählten Arbeitskopie ohne an eine bestehende PTY zu schreiben', async () => {
  const { start, input, ptys, linked, close } = launch()
  try {
    const result = await start(
      folder,
      linked,
      input('codex'),
      () => true,
      () => ({ dispose: vi.fn() }),
      async () => true
    )
    expect(result).toHaveProperty('value')
    expect(ptys.last().request).toMatchObject({ cwd: linked, args: ['--', 'Nutze {{branch}}\n@README.md'] })
  } finally {
    close()
  }
})
