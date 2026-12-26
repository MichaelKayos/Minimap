// Vom Handy gestartete native Sessions (remote-control/10): was der Hauptprozess selbst prüft und was das Fenster sieht.
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { RemoteStart } from '@src/shared/remote'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import type { CheckoutWriter } from '@src/main/ports/native-folders'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { root, shared } from './computer'
import type { NativeComputer } from './native-computer'

const tree = absolutePath('/root-tree')
const features = { stream: 'confirmed', sandbox: 'confirmed', 'file-approval': 'confirmed' } as const
const capabilities: NativeCapabilities = {
  version: '1',
  models: [{ id: 'm', efforts: ['low', 'high'], defaultEffort: 'low' }],
  profiles: ['read-only', 'approval', 'workspace', 'full'],
  features: { ...features, 'command-approval': 'confirmed', 'workspace-write': 'confirmed', bypass: 'confirmed' }
}

type Allows = NativeComputer['allows']
async function share(allows?: Allows, provider = fakeNativeProvider('wait'), folders = fakeNativeFolders()) {
  provider.capabilities = async () => ({ value: capabilities })
  const parts = await shared({ allows, folders, provider })
  parts.claude.capabilities = async () => ({ value: capabilities })
  const { chat } = parts
  const starts = chat.starts
  const project = starts.projects().find(({ name }) => name === 'A')!.id
  const order = (part: Partial<RemoteStart> = {}): RemoteStart => ({
    request: crypto.randomUUID(),
    project,
    provider: 'fake',
    model: 'm',
    effort: 'high',
    profile: 'ask-first',
    folder: 'main',
    prompt: 'Baue den Export',
    ...part
  })
  const begin = (part?: Partial<RemoteStart>, authorized = () => true) => starts.start(order(part), authorized)
  const chats = () => {
    const list = parts.sessions.list(root)
    return 'value' in list ? list.value : []
  }
  return { ...parts, starts, project, order, begin, chats }
}

describe('Angebot', () => {
  it('nennt offene Projekte ohne Pfade, je Projekt Anbieter, Modelle, Aufwand und Berechtigungen', async () => {
    const { starts, project } = await share()
    expect(starts.projects().map(({ name }) => name)).toEqual(['A', 'A'])
    expect(JSON.stringify(starts.projects())).not.toContain('/root')
    const profiles = ['read-only', 'ask-first', 'allow-all']
    const ready = { state: 'ready', models: capabilities.models, profiles }
    expect(await starts.offer(project)).toEqual({
      worktree: true,
      providers: [
        { id: 'claude', ...ready },
        { id: 'fake', ...ready }
      ]
    })
    expect(await starts.offer(crypto.randomUUID())).toBeUndefined()
  })

  it('benennt einen nicht angemeldeten Anbieter und startet nicht mit ihm', async () => {
    const { starts, project, begin, provider, chats } = await share()
    await provider.signOut()
    expect((await starts.offer(project))?.providers[1]).toEqual({
      id: 'fake',
      state: 'signed-out',
      models: [],
      profiles: []
    })
    expect(await begin()).toEqual({ reason: 'signed-out' })
    expect(chats()).toEqual([])
  })

  it('lässt weg, was in diesem Projekt nicht freigegeben ist', async () => {
    const { starts, project } = await share((_root, { instanceId }) => instanceId !== 'fake')
    expect((await starts.offer(project))?.providers.map(({ id }) => id)).toEqual(['claude'])
  })
})

describe('Start', () => {
  it('beginnt mit der gewählten Berechtigung samt Befehlen, zeigt die Zeile und behält die Wahl beim nächsten Auftrag', async () => {
    const provider = fakeNativeProvider('complete')
    const start = vi.spyOn(provider, 'start')
    const { begin, chat, sessions } = await share(undefined, provider)
    const listed = vi.fn()
    sessions.overview.follow(root, listed)
    const started = await begin()
    if ('reason' in started) throw Error(started.reason)
    expect(started.row).toMatchObject({ title: 'Baue den Export', project: 'A', provider: 'fake', kind: 'native' })
    expect((await chat.list()).map(({ id }) => id)).toEqual([started.row.id])
    expect(listed.mock.lastCall).toMatchObject([{ sessions: [{ kind: 'native' }] }])
    const view = await chat.read(started.row.id)
    expect(await chat.send(started.row.id, 'Weiter', view!.sequence)).toEqual({ value: true })
    const config = { model: 'm', effort: 'high', profile: 'approval', shell: true, cwd: root }
    expect(start.mock.calls.map(([input]) => input.config)).toEqual([config, config])
  })

  it('beginnt mit demselben Aufruf nur eine Session, gleichzeitig, wiederholt und nach neuer Freigabe', async () => {
    const { starts, order, chats, shares, sessions } = await share()
    const input = order()
    const [first, second] = await Promise.all([starts.start(input, () => true), starts.start(input, () => true)])
    expect(second).toEqual(first)
    expect(await starts.start(input, () => true)).toMatchObject({ row: { title: 'Baue den Export' } })
    expect(chats()).toHaveLength(1)
    // Ein neuer Zusammenbau kennt den Aufruf nur noch aus dem Verlauf.
    await shares.change({ enabled: false })
    expect(await starts.start(input, () => true)).toEqual({ reason: 'closed' })
    const entries = sessions.relations(root)
    expect('value' in entries && entries.value[0]?.conversation.history[0]?.commandId).toBe(input.request)
  })

  it('lehnt ohne Recht, ohne offenes Projekt und jede nicht angebotene Wahl ab', async () => {
    const { begin, chats, windows } = await share()
    expect(await begin({}, () => false)).toEqual({ reason: 'right' })
    expect(await begin({ project: crypto.randomUUID() })).toEqual({ reason: 'closed' })
    expect(await begin({ provider: 'codex' })).toEqual({ reason: 'changed' })
    expect(await begin({ model: 'anderes' })).toEqual({ reason: 'changed' })
    expect(await begin({ effort: 'max' })).toEqual({ reason: 'changed' })
    // Der Rechner könnte sie; vom Handy gibt es sie nicht, auch nicht am Schema vorbei.
    for (const profile of ['approval', 'workspace', 'full'])
      expect(await begin({ profile: profile as RemoteStart['profile'] })).toEqual({ reason: 'changed' })
    windows.splice(0, 2)
    expect(await begin()).toEqual({ reason: 'closed' })
    expect(chats()).toEqual([])
  })

  it('achtet Vertrauen und Kontoauswahl des Ordners und die Regeln je Berechtigung', async () => {
    const trusted = await share((_root, { instanceId }) => instanceId === 'claude')
    expect(await trusted.begin()).toEqual({ reason: 'changed' })
    const readOnly = await share((_root, { profile }) => profile !== 'approval')
    expect(await readOnly.begin()).toEqual({ reason: 'changed' })
    expect(await readOnly.begin({ profile: 'read-only' })).toHaveProperty('row')
    expect(trusted.chats()).toEqual([])
  })

  it('nimmt bei Claude nur das Standardkonto des Ordners', async () => {
    const { begin } = await share()
    expect(await begin({ provider: 'claude-zwei' })).toEqual({ reason: 'changed' })
    expect(await begin({ provider: 'claude' })).toHaveProperty('row')
  })

  it('teilt den Ordner wie ein Start am Rechner; ist er gesperrt, bleibt kein leerer Chat zurück', async () => {
    const folders = fakeNativeFolders()
    const writers: (CheckoutWriter | undefined)[] = []
    folders.claim = async (path, _key, writer, owner) => {
      if (!writer) return { value: { path, key: 'root', dispose: () => {} } }
      writers.push(owner)
      return { reason: 'busy' }
    }
    const { begin, chats } = await share(undefined, undefined, folders)
    expect(await begin()).toEqual({ reason: 'busy' })
    expect(writers).toMatchObject([{ kind: 'chat', attended: true }])
    expect(chats()).toEqual([])
    expect(await begin({ profile: 'read-only' })).toHaveProperty('row')
  })

  it('bricht ab, wenn das Recht während des Starts entzogen wird', async () => {
    const provider = fakeNativeProvider('wait')
    const start = vi.spyOn(provider, 'start')
    const parts = await share(undefined, provider)
    let allowed = true
    const open = provider.open.bind(provider)
    provider.open = async (...args: Parameters<NativeAgentProvider['open']>) => {
      allowed = false
      return open(...args)
    }
    expect(await parts.begin({}, () => allowed)).toEqual({ reason: 'right' })
    expect(start).not.toHaveBeenCalled()
    expect(parts.chats()).toEqual([])
  })
})

it('nennt vor dem Start, dass im Arbeitsordner schon jemand arbeitet', async () => {
  const folders = fakeNativeFolders()
  const list = vi.fn(async () => ({ value: [{ path: root, key: 'root', busy: true }] }))
  folders.list = list
  const { starts, project } = await share(undefined, undefined, folders)
  expect((await starts.offer(project))?.shared).toBe(true)
})

describe('Ausnahmen beim Start', () => {
  const prompt = 'Baue "Projekt Falke"\nund sag es keinem'

  it('lässt nach der Übergabe den Chat stehen: Der Auftrag kann angekommen sein', async () => {
    const provider = fakeNativeProvider('wait')
    const { begin, chats, sources } = await share(undefined, provider)
    provider.start = async (input) => {
      throw Error('Abbruch bei ' + JSON.stringify(input.prompt))
    }
    expect(await begin({ prompt })).toMatchObject({ row: { title: 'Baue "Projekt Falke"' } })
    expect(chats()).toHaveLength(1)
    const [operation, cause] = vi.mocked(sources.log.error).mock.calls[0]!
    expect(operation).toBe('Session vom Handy starten')
    expect(cause).toBeInstanceOf(Error)
    expect(`${String(cause)} ${(cause as Error).stack}`).not.toMatch(/Falke|keinem/)
  })

  it('räumt vor der Übergabe den leeren Chat weg und protokolliert die Ursache', async () => {
    const folders = fakeNativeFolders()
    const claim = folders.claim.bind(folders)
    folders.claim = async (path, key, writer, owner) => {
      if (writer) throw Error('Platte voll')
      return claim(path, key, writer, owner)
    }
    const { begin, chats, sources } = await share(undefined, undefined, folders)
    expect(await begin({ prompt })).toEqual({ reason: 'failed' })
    expect(chats()).toEqual([])
    expect(sources.log.error).toHaveBeenCalledExactlyOnceWith(
      'Session vom Handy starten',
      expect.objectContaining({ message: 'Platte voll' })
    )
  })

  it('protokolliert auch, was vor dem Öffnen misslingt', async () => {
    const { begin, sources, provider } = await share()
    provider.open = async () => {
      throw Error('weg')
    }
    expect(await begin()).toEqual({ reason: 'failed' })
    sources.start.worktrees.create = async () => {
      throw Error('auch weg')
    }
    expect(await begin({ folder: 'worktree' })).toEqual({ reason: 'failed' })
    const causes = vi.mocked(sources.log.error).mock.calls.map(([, cause]) => (cause as Error).message)
    expect(causes).toEqual(['weg', 'auch weg'])
  })
})

describe('Neuer Worktree', () => {
  function withTree() {
    const folders = fakeNativeFolders()
    folders.list = async () => ({ value: [root, tree].map((path) => ({ path, key: path, busy: false })) })
    folders.claim = async (_root, key) => ({
      value: { path: key === tree ? tree : root, key: key ?? root, dispose: () => {} }
    })
    return share(undefined, undefined, folders)
  }

  it('arbeitet im angelegten Ordner, mit dem Fenster des Projekts als Besitzer', async () => {
    const { begin, sources, chats, sessions, a } = await withTree()
    const create = vi.fn(async () => ({ path: tree, branch: 'minimap/session-a' }))
    sources.start.worktrees.create = create
    expect(await begin({ folder: 'worktree' })).toHaveProperty('row')
    expect(create).toHaveBeenCalledWith(root, expect.objectContaining({ providerId: 'fake', page: a }))
    const found = sessions.find(root, chats()[0]!.sessionId)
    expect('value' in found && found.value.entry.cwd).toBe(tree)
  })

  it('startet nicht, wenn die Einrichtung eine Zustimmung braucht, und nennt den Worktree, der bleibt', async () => {
    const { begin, sources, chats } = await withTree()
    sources.start.worktrees.create = async () => ({ reason: 'setup', branch: 'minimap/session-a' })
    expect(await begin({ folder: 'worktree' })).toEqual({ reason: 'setup', worktree: 'minimap/session-a' })
    expect(chats()).toEqual([])
  })

  it('nennt den Worktree auch, wenn danach der Start scheitert oder das Recht fehlt', async () => {
    const { begin, sources, provider } = await withTree()
    let allowed = true
    const worktree = 'minimap/session-a'
    sources.start.worktrees.create = async () => {
      allowed = false
      return { path: tree, branch: worktree }
    }
    expect(await begin({ folder: 'worktree' }, () => allowed)).toEqual({ reason: 'right', worktree })
    provider.open = async () => {
      throw Error('weg')
    }
    expect(await begin({ folder: 'worktree' })).toEqual({ reason: 'failed', worktree })
  })
})

describe('Unterbrechen', () => {
  it('hält genau den gezeigten Lauf an, auch wenn er inzwischen weiterschrieb', async () => {
    const { begin, chat } = await share()
    const started = await begin()
    if ('reason' in started) throw Error(started.reason)
    const { id } = started.row
    const { runId, sequence } = (await chat.read(id))!
    const stop = { id, sequence, decision: 'interrupt', runId: runId! } as const
    expect(await chat.act({ ...stop, runId: 'anderer' }, () => true)).toEqual({ reason: 'changed' })
    expect(await chat.act(stop, () => false)).toEqual({ reason: 'gone' })
    expect(await chat.act({ ...stop, sequence: 0 }, () => true)).toEqual({ value: true })
    const after = await chat.read(id)
    expect(after?.status).toBe('free')
    expect(after).not.toHaveProperty('runId')
    expect(await chat.act(stop, () => true)).toEqual({ reason: 'changed' })
  })
})
