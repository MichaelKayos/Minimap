/** Eine Idee vom Handy (remote-control/20): eigener Worktree, was der Agent darf, und wie sie in der Liste steht. */
import { describe, expect, it, vi } from 'vitest'
import type { IdeaPublish } from '@src/main/ports/idea-publish'
import type { PullViews, RemoteSources } from '@src/main/remote-control/sources'
import type { PrGlance } from '@src/shared/pull-request-view'
import { absolutePath } from '@src/shared/brands'
import type { RemoteStart } from '@src/shared/remote'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { ticketsIn } from '@src/shared/pull-request-record'
import { root, shared, startable } from './computer'

const tree = absolutePath('/root-tree')

async function share(sources: Partial<RemoteSources> = {}) {
  const folders = fakeNativeFolders()
  folders.list = async () => ({ value: [root, tree].map((path) => ({ path, key: path, busy: false })) })
  folders.claim = async (_root, key) => ({
    value: { path: key === tree ? tree : root, key: key ?? root, dispose: () => {} }
  })
  const provider = fakeNativeProvider('wait')
  provider.capabilities = async () => ({ value: startable })
  const answer = vi.spyOn(provider, 'answer')
  const start = vi.spyOn(provider, 'start')
  /** Nur was unter `plan/` liegt, gilt hier als innen; die echte Regel prüft `native-idea.platform.test.ts`. */
  const checkReference = async (_cwd: string, path: string) => (path.startsWith('plan/') ? path : undefined)
  const files = { readText: vi.fn(), checkReference } as never
  const parts = await shared({ folders, provider, files, sources })
  const create = vi.fn<typeof parts.sources.start.worktrees.create>(async () => ({ path: tree, branch: 'minimap/csv' }))
  parts.sources.start.worktrees.create = create
  const { starts } = parts.chat
  const order: RemoteStart = {
    request: crypto.randomUUID(),
    project: starts.projects()[0]!.id,
    provider: 'fake',
    model: 'm',
    effort: null,
    profile: 'ask-first',
    folder: 'idea',
    prompt: 'Export als CSV'
  }
  const begin = (part: Partial<RemoteStart> = {}, authorized = () => true) =>
    starts.start({ ...order, request: crypto.randomUUID(), ...part }, authorized)
  const chats = () => {
    const list = parts.sessions.list(root)
    return 'value' in list ? list.value : []
  }
  /** Beginnt die Idee und lässt ihren Agenten etwas anfragen. */
  async function asked(request: object) {
    const started = await begin()
    if ('reason' in started) throw new Error(started.reason)
    const { sessionId } = chats()[0]!
    const { runId } = start.mock.calls[0]![0]
    provider.report(sessionId, { kind: 'requested', runId, request: { requestId: 'q', actionId: 'a', ...request } })
    await new Promise((resolve) => setTimeout(resolve))
    return { id: started.row.id, sessionId }
  }
  return { ...parts, provider, answer, start, create, begin, chats, asked }
}

describe('Beginn', () => {
  it('bekommt einen eigenen Worktree und den Ablauf, zeigt aber nur die Worte des Nutzers', async () => {
    const { begin, create, start, chat } = await share()
    const started = await begin()
    if ('reason' in started) throw new Error(started.reason)
    expect(started.row).toMatchObject({ title: 'Export als CSV', idea: {}, status: 'running' })
    const { area } = create.mock.calls[0]![1].idea!
    expect(area).toMatch(/^export-als-csv-[0-9a-f]{4}$/)
    const { prompt, config } = start.mock.calls[0]![0]
    expect(config.cwd).toBe(tree)
    expect(prompt).toContain(`.scratch/${area}/spec.md`)
    expect((await chat.read(started.row.id))?.history?.entries[0]).toMatchObject({ text: 'Export als CSV' })
  })

  it('nimmt nach einem Fehler für denselben Text denselben Bereich', async () => {
    const { begin, create } = await share()
    create.mockResolvedValue({ reason: 'worktree' })
    expect(await begin()).toEqual({ reason: 'worktree' })
    await begin()
    await begin({ prompt: 'Export als CSV\nmit Filter' })
    const [first, second, other] = create.mock.calls.map(([, { idea }]) => idea!.area)
    expect(second).toBe(first)
    expect(other).not.toBe(first)
  })

  it('beginnt nicht ohne das Recht und nicht nur lesend', async () => {
    const { begin, create, chats } = await share()
    expect(await begin({}, () => false)).toEqual({ reason: 'right' })
    expect(await begin({ profile: 'read-only' })).toEqual({ reason: 'changed' })
    expect(create).not.toHaveBeenCalled()
    expect(chats()).toEqual([])
  })
})

describe('Was ohne Rückfrage geht', () => {
  it('eine Datei im Worktree, einmalig erlaubt', async () => {
    const { asked, answer } = await share()
    await asked({ kind: 'file', subject: '/root-tree/plan/a.md', files: ['plan/a.md'] })
    expect(answer).toHaveBeenCalledOnce()
    expect(answer.mock.calls[0]![0]).toMatchObject({ requestId: 'q', decision: 'approve' })
  })

  it.each([
    ['eine Datei außerhalb', { kind: 'file', subject: '/root/a.md', files: ['../root/a.md'] }],
    ['eine Datei ohne sichere Angabe', { kind: 'file', subject: 'a.md' }],
    ['ein Befehl', { kind: 'command', subject: 'npm test' }],
    ['eine Frage', { kind: 'question', subject: 'Welches Format?' }]
  ])('%s wartet auf den Nutzer', async (_name, request) => {
    const { asked, answer, chat } = await share()
    const { id } = await asked(request)
    expect(answer).not.toHaveBeenCalled()
    expect((await chat.list()).find((row) => row.id === id)?.status).toBe('needs-you')
  })
})

it('erlaubt einen Befehl vom Handy für die ganze Session, genau diesen und nur mit dem Recht', async () => {
  const { asked, answer, chat, provider } = await share()
  const { id, sessionId } = await asked({ kind: 'command', subject: 'npm test' })
  const view = await chat.read(id)
  const { requestId, actionId, runId } = view!.requests![0]!
  const allow = { id, requestId, actionId, runId, sequence: view!.sequence, decision: 'approve-session' as const }
  expect(await chat.act(allow, () => false)).toEqual({ reason: 'gone' })
  expect(answer).not.toHaveBeenCalled()
  answer.mockResolvedValueOnce({ value: true })
  expect(await chat.act(allow, () => true)).toEqual({ value: true })
  provider.report(sessionId, { kind: 'resolved', runId, requestId, actionId, decision: 'approve' })
  const again = (subject: string, one: string) =>
    provider.report(sessionId, {
      kind: 'requested',
      runId,
      request: { requestId: one, actionId: one, kind: 'command', subject }
    })
  again('npm test', 'gleich')
  again('npm test -- --watch', 'anders')
  await vi.waitFor(() => expect(answer).toHaveBeenCalledTimes(2))
  expect(answer.mock.calls[1]![0]).toMatchObject({ requestId: 'gleich', decision: 'approve' })
})

it('erlaubt mit „Alles erlauben“ vom Handy auch, was auf den Nutzer wartete, und fragt danach wieder', async () => {
  const { asked, answer, chat } = await share()
  const { id } = await asked({ kind: 'file', subject: '/root/a.md', files: ['../root/a.md'] })
  const { sequence, allowsAll } = (await chat.read(id))!
  expect(allowsAll).toBe(false)
  const all = { id, sequence, decision: 'allow-all' as const }
  expect(await chat.act({ ...all, on: true }, () => false)).toEqual({ reason: 'gone' })
  expect(answer).not.toHaveBeenCalled()
  expect(await chat.act({ ...all, on: true }, () => true)).toEqual({ value: true })
  await vi.waitFor(() => expect(answer).toHaveBeenCalledOnce())
  expect((await chat.read(id))?.allowsAll).toBe(true)
  await chat.act({ ...all, on: false }, () => true)
  expect((await chat.read(id))?.allowsAll).toBe(false)
})

it('beginnt mit „Alles erlauben“ schon vor dem ersten Auftrag, sonst wie „Erst fragen“', async () => {
  const { begin, start, chat } = await share()
  const started = await begin({ profile: 'allow-all' })
  if ('reason' in started) throw new Error(started.reason)
  expect(start.mock.calls[0]![0].config).toMatchObject({ profile: 'approval', shell: true })
  expect((await chat.read(started.row.id))?.allowsAll).toBe(true)
})

describe('Entwurf', () => {
  /** Plan und Tickets im Worktree der Idee; andere Ordner liest niemand. */
  async function drafted(spec: string, issues: string[] = []) {
    const parts = await share()
    const paths: string[] = []
    parts.sources.files = {
      list: async () => issues.map((name) => ({ name, kind: 'file' })),
      readText: async (cwd, path) => {
        paths.push(`${cwd}/${path}`)
        return { text: path.endsWith('spec.md') ? spec : `# ${path.split('/').at(-1)}`, version: '1' }
      }
    }
    const started = await parts.begin()
    if ('reason' in started) throw new Error(started.reason)
    const finish = () =>
      parts.provider.report(parts.chats()[0]!.sessionId, {
        kind: 'completed',
        runId: parts.start.mock.calls[0]![0].runId
      })
    return { ...parts, id: started.row.id, paths, finish }
  }

  it('kommt aus dem eigenen Worktree, mit den Tickets in Baureihenfolge', async () => {
    const names = ['10-c.md', '02-b.md', 'notiz.md', '01-a.md']
    const { chat, id, create, paths } = await drafted('## Ergebnis\nEine Datei.', names)
    const view = await chat.read(id)
    expect(view?.draft).toMatchObject({ outcome: 'Eine Datei.', tickets: ['a.md', 'b.md', 'c.md'] })
    const { area } = create.mock.calls[0]![1].idea!
    expect(paths.every((path) => path.startsWith(`/root-tree/.scratch/${area}/`))).toBe(true)
  })

  it('nennt in der Liste die nächste offene Frage, sobald der Agent nicht mehr arbeitet', async () => {
    const { chat, finish } = await drafted('## Offene Fragen\n- Welches Format?\n- Welcher Name?')
    expect((await chat.list())[0]?.idea).toEqual({})
    finish()
    expect((await chat.list())[0]).toMatchObject({ status: 'free', idea: { question: 'Welches Format?' } })
  })

  it('ist ohne offene Frage und mit Tickets vollständig', async () => {
    const { chat, finish } = await drafted('## Ergebnis\nEine Datei.', ['01-a.md'])
    finish()
    expect((await chat.list())[0]?.idea).toEqual({ complete: true })
  })
})

describe('Draft-PR', () => {
  const place = { repository: 'example/buchungen', isPublic: true }
  async function publishing(sources: Partial<RemoteSources> = {}) {
    const parts = await share(sources)
    const port = {
      place: vi.fn<IdeaPublish['place']>(async () => ({ value: place })),
      publish: vi.fn<IdeaPublish['publish']>(async () => ({ value: 12 }))
    }
    // Vor dem Anmelden der Freigabe steht der Dienst schon: Er liest die Quellen erst beim Auftrag.
    parts.sources.publish = port
    parts.sources.files.list = async () => [{ name: '01-export.md', kind: 'file' }]
    const started = await parts.begin()
    if ('reason' in started) throw new Error(started.reason)
    const { id } = started.row
    const { sessionId } = parts.chats()[0]!
    const { runId } = parts.start.mock.calls[0]![0]
    const finish = () => parts.provider.report(sessionId, { kind: 'completed', runId })
    const asks = () =>
      parts.provider.report(sessionId, {
        kind: 'requested',
        runId,
        request: { requestId: 'q', actionId: 'a', kind: 'question', subject: 'Welches Format?' }
      })
    const answered = () =>
      parts.provider.report(sessionId, {
        kind: 'resolved',
        runId,
        requestId: 'q',
        actionId: 'a',
        decision: 'reply'
      })
    const publish = (request: string = crypto.randomUUID(), authorized = () => true) =>
      parts.chat.ideas.publish({ request, id, ...place }, authorized)
    const state = async () => (await parts.chat.read(id))?.publication
    return { ...parts, port, id, finish, asks, answered, publish, state }
  }

  it('entsteht erst auf Auftrag, mit dem gezeigten Ziel, und bleibt an der Idee gespeichert', async () => {
    const { finish, port, publish, state, chat, id, create, sessions } = await publishing()
    finish()
    expect(await chat.ideas.place(id)).toEqual(place)
    expect(port.publish).not.toHaveBeenCalled()
    expect(await state()).toEqual({})
    expect(await publish()).toEqual({ number: 12 })
    const { area } = create.mock.calls[0]![1].idea!
    const [cwd, order] = port.publish.mock.calls[0]!
    expect([cwd, order]).toMatchObject(['/root-tree', { ...place, area, create: true }])
    // Daran erkennt die Erweiterung Pull Requests die Tickets und damit den Fortschritt.
    expect(ticketsIn(order.section)).toEqual([`.scratch/${area}/issues/01-export.md`])
    expect(await state()).toEqual({ number: 12 })
    const saved = sessions.relations(root)
    expect('value' in saved && saved.value[0]?.idea).toEqual({ area, pull: { ...place, number: 12 } })
  })

  it('läuft bei doppeltem Antippen einmal und kennt das Ergebnis danach noch', async () => {
    const { finish, port, publish } = await publishing()
    finish()
    const request = crypto.randomUUID()
    expect(await Promise.all([publish(request), publish(request)])).toEqual([{ number: 12 }, { number: 12 }])
    expect(await publish(request)).toEqual({ number: 12 })
    expect(port.publish).toHaveBeenCalledOnce()
  })

  it('arbeitet zwei Aufträge nacheinander ab', async () => {
    const { finish, port, publish } = await publishing()
    finish()
    let atOnce = 0
    let most = 0
    port.publish.mockImplementation(async () => {
      most = Math.max(most, ++atOnce)
      await new Promise((resolve) => setTimeout(resolve))
      atOnce--
      return { value: 12 }
    })
    await Promise.all([publish(), publish()])
    expect([port.publish.mock.calls.length, most]).toEqual([2, 1])
  })

  it('wartet, solange der Agent schreibt, und braucht das Recht und das offene Projekt', async () => {
    const { finish, port, publish, windows } = await publishing()
    expect(await publish()).toEqual({ reason: 'busy' })
    finish()
    expect(await publish(undefined, () => false)).toEqual({ reason: 'gone' })
    windows.splice(0)
    expect(await publish()).toEqual({ reason: 'gone' })
    expect(port.publish).not.toHaveBeenCalled()
  })

  it('führt den Entwurf vor der Übergabe noch einmal nach und übergibt sonst nicht', async () => {
    const items: PrGlance[] = [
      { id: 'g', number: 12, title: '', stage: null, draft: true, review: false, blocked: false, blockers: [] }
    ]
    const views: PullViews = {
      list: async () => ({ value: { project: 'p', items, syncedAt: 1 } }),
      refresh: async () => ({ value: {} }),
      read: async () => ({ reason: 'missing' })
    }
    const hand = vi.fn(async () => ({ value: true as const }))
    const { asks, answered, finish, publish, chat, port } = await publishing({
      pulls: () => views,
      pullSessions: () => ({
        place: async () => ({ value: { worktree: null, branch: 'csv', sessions: [] } }),
        places: async () => ({ value: [] }),
        link: async () => ({ value: true })
      }),
      pullHandover: () => ({ hand, asked: async () => ({ reason: 'github' }) })
    })
    asks()
    await publish()
    const pull = (await chat.pulls.list()).rows[0]!.id
    const give = () => chat.pulls.hand({ pull, move: 'give' }, () => true)
    expect(await give()).toEqual({ reason: 'busy' })
    answered()
    finish()
    await vi.waitFor(() => expect(port.publish).toHaveBeenCalledTimes(2))
    for (const [failed, reason] of [
      ['push', 'unpushed'],
      ['github', 'github'],
      ['signed-out', 'signed-out']
    ] as const) {
      port.publish.mockResolvedValueOnce({ reason: failed })
      expect(await give()).toEqual({ reason })
    }
    expect(hand).not.toHaveBeenCalled()
    expect(await give()).toEqual({})
    expect(port.publish.mock.lastCall![1]).toMatchObject({ create: false })
    expect(hand).toHaveBeenCalledOnce()
  })

  it('nennt den Grund, bis es gelingt', async () => {
    const { finish, port, publish, state } = await publishing()
    finish()
    port.publish.mockResolvedValueOnce({ reason: 'push' })
    expect(await publish()).toEqual({ reason: 'push' })
    expect(await state()).toEqual({ problem: 'push' })
    await publish()
    expect(await state()).toEqual({ number: 12 })
  })

  it('führt ihn mit jeder neuen Frage und am Ende nach, auch bei ausgeschalteter Freigabe', async () => {
    const { asks, answered, finish, port, publish, shares } = await publishing()
    asks()
    expect(port.publish).not.toHaveBeenCalled()
    await publish()
    await shares.change({ enabled: false })
    answered()
    finish()
    await vi.waitFor(() => expect(port.publish).toHaveBeenCalledTimes(2))
    expect(port.publish.mock.calls[1]![1]).toMatchObject({ ...place, create: false })
  })
})

describe('Liste', () => {
  it('nennt die offene Frage', async () => {
    const { asked, chat } = await share()
    await asked({ kind: 'question', subject: 'Welches Format?\nCSV oder JSON' })
    expect((await chat.list())[0]?.idea).toEqual({ question: 'Welches Format?' })
  })

  it('behält eine Idee, deren Chat endete, und setzt sie mit der nächsten Nachricht fort', async () => {
    const { begin, chat, provider, chats, start } = await share()
    const started = await begin()
    if ('reason' in started) throw new Error(started.reason)
    const { sessionId } = chats()[0]!
    provider.report(sessionId, { kind: 'completed', runId: start.mock.calls[0]![0].runId })
    await provider.close(sessionId)
    const [row] = await chat.list()
    expect(row).toMatchObject({ status: 'free', idea: {} })
    const view = await chat.read(row!.id)
    expect(view).toMatchObject({ writable: true, restarts: true })
    expect(
      await chat.send(
        row!.id,
        'Weiter',
        view!.sequence,
        () => true,
        () => false
      )
    ).toEqual({ reason: 'unsuited' })
    expect(start).toHaveBeenCalledOnce()
    expect(await chat.send(row!.id, 'Weiter', view!.sequence)).toEqual({ value: true })
    expect(start).toHaveBeenCalledTimes(2)
    expect(start.mock.calls[1]![0].prompt).toBe('Weiter')
  })
})
