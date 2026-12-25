/** „In neuem Chat fortsetzen“ vom Handy (remote-control/11): was der Rechner beim direkten Aufruf selbst prüft. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeFolders } from '@src/main/git'
import type { RemoteStart } from '@src/shared/remote'
import type { HistoryEntry, Session } from '@src/shared/session'
import { terminalOccupancy } from '@src/shared/sessions/checkout-occupancy'
import { sid } from '@tests/fakes/session-id'
import { said } from '@tests/fakes/session-history'
import { computer, inTerminal, route, startable } from './computer'

const history: HistoryEntry[] = [
  { kind: 'message', role: 'user', text: 'Zeig die Tabelle an' },
  { kind: 'tool', name: 'Edit', subagent: false, target: '/other/src/tabelle.ts' },
  ...said('Der Filter fehlt noch')
]
const other = absolutePath('/other')
const all = { ask: true, latest: true, files: true }

/** Ein Rechner mit einer laufenden Session in einem fremden Terminal des Projekts `/other`. */
async function outside(folders?: ReturnType<typeof createNativeFolders>) {
  const parts = await computer(folders ? { folders } : {})
  const { rows, transcripts, chat, sources, sessions } = parts
  parts.provider.capabilities = async () => ({ value: startable })
  const start = vi.spyOn(parts.provider, 'start')
  rows.push(inTerminal('a', { location: 'terminal', status: 'running' }))
  transcripts.set('a', history)
  const list = await chat.list()
  const id = list.find((row) => row.kind === 'terminal')!.id
  const view = await chat.read(id)
  const order = (part: Partial<RemoteStart> = {}): RemoteStart => ({
    request: crypto.randomUUID(),
    project: view!.continueIn!,
    provider: 'fake',
    model: 'm',
    effort: null,
    profile: 'approval',
    folder: 'main',
    prompt: 'Bau den Filter',
    source: { session: id, parts: all },
    ...part
  })
  const begin = (part?: Partial<RemoteStart>, authorized = () => true) => chat.starts.start(order(part), authorized)
  const chats = () => {
    const found = sessions.list(other)
    return 'value' in found ? found.value : []
  }
  const create = vi.fn(async () => ({ reason: 'worktree' as const }))
  sources.start.worktrees.create = create
  return { ...parts, id, native: list.find((row) => row.kind === 'native')!.id, order, begin, chats, start, create }
}

it('beginnt mit dem Auftrag und den gewählten Teilen; das Handy bekommt davon nur den Auftrag zurück', async () => {
  const { begin, start, chat } = await outside()
  const started = await begin()
  if ('reason' in started) throw Error(started.reason)
  const { prompt } = start.mock.calls[0]![0]
  expect(prompt).toMatch(/^Bau den Filter\n[^]*> Zeig die Tabelle an\n[^]*> Der Filter fehlt noch\n[^]*tabelle\.ts$/)
  expect(started.row).toMatchObject({ title: 'Bau den Filter', kind: 'native' })
  const view = await chat.read(started.row.id)
  expect(view?.turns.map((turn) => turn.prompt)).toEqual(['Bau den Filter'])
  expect(JSON.stringify([started, view, await chat.list()])).not.toMatch(/Zeig die Tabelle|Filter fehlt|tabelle\.ts/)
})

it('beginnt neben einer freien Vorlage nur in einem neuen Worktree; ihren Ordner belegt sie selbst', async () => {
  const tree = '/other-tree'
  let active: Session[] = []
  const folders = createNativeFolders({
    platform: 'posix',
    linked: async (root) => (root === other ? [tree] : []),
    realPath: async (path) => path,
    directoryId: async (path) => path,
    reserve: () => ({ dispose() {} }),
    occupied: async () => (path) =>
      terminalOccupancy(
        'posix',
        path,
        active.map((row) => ({ ...row, resuming: false, stopping: false })),
        false
      )
  })
  const { begin, rows, sources } = await outside(folders)
  rows[0]!.status = 'free'
  active = rows
  sources.start.worktrees.create = async () => ({ path: tree, branch: 'minimap/session-a' })
  expect(await begin({ folder: 'main' })).toEqual({ reason: 'busy' })
  expect(await begin({ folder: 'worktree' })).toHaveProperty('row')
})

it('lässt die Vorlage unberührt: Sie wird gelesen, sonst geschieht an ihr nichts', async () => {
  const { begin, sources, rows, sessionHistory, transcripts, start, chats } = await outside()
  const before = structuredClone([rows, [...transcripts]])
  const touched = vi.fn(() => undefined)
  Object.assign(sources.terminals, {
    terminalForInput: touched,
    beginPrompt: () => !!touched(),
    endPrompt: touched
  })
  sessionHistory.mockClear()
  expect(await begin()).toHaveProperty('row')
  expect(sessionHistory.mock.calls.map(([id]) => id)).toEqual([sid('a')])
  expect(touched).not.toHaveBeenCalled()
  expect([rows, [...transcripts]]).toEqual(before)
  expect(start).toHaveBeenCalledOnce()
  expect(chats().map(({ sessionId }) => sessionId)).not.toContain(sid('a'))
})

it('beginnt bei doppeltem Absenden eine Session und liest die Vorlage danach nicht wieder', async () => {
  const { chat, order, chats, rows, sessionHistory } = await outside()
  const input = order()
  const send = () => chat.starts.start(input, () => true)
  const [first, second] = await Promise.all([send(), send()])
  expect(first).toHaveProperty('row')
  expect(second).toEqual(first)
  // Auch wenn die Vorlage inzwischen endete.
  rows.length = 0
  sessionHistory.mockClear()
  expect(await send()).toHaveProperty('row')
  expect(sessionHistory).not.toHaveBeenCalled()
  expect(chats()).toHaveLength(1)
})

describe('lehnt ab und legt dabei weder Chat noch Worktree an', () => {
  it('ohne das Recht, auch wenn es während des Lesens endet', async () => {
    const { begin, chats, create, sessionHistory } = await outside()
    sessionHistory.mockClear()
    expect(await begin({ folder: 'worktree' }, () => false)).toEqual({ reason: 'right' })
    expect(sessionHistory).not.toHaveBeenCalled()
    let allowed = true
    sessionHistory.mockImplementationOnce(async () => {
      allowed = false
      return { value: history }
    })
    expect(await begin({ folder: 'worktree' }, () => allowed)).toEqual({ reason: 'right' })
    expect([chats(), create.mock.calls]).toEqual([[], []])
  })

  it('bei geschlossenem Projekt der Vorlage, auch aus einem anderen offenen Projekt', async () => {
    const { chat, begin, windows, other: page, start } = await outside()
    start.mockClear()
    windows.splice(windows.indexOf(page), 1)
    expect(await begin()).toEqual({ reason: 'closed' })
    const open = chat.starts.projects()[0]!.id
    expect(await begin({ project: open })).toEqual({ reason: 'closed' })
    expect(start).not.toHaveBeenCalled()
  })

  it('in ein anderes offenes Projekt', async () => {
    const { chat, order, begin, start, sessionHistory } = await outside()
    const { project } = order()
    sessionHistory.mockClear()
    start.mockClear()
    const elsewhere = chat.starts.projects().find(({ id }) => id !== project)!.id
    expect(await begin({ project: elsewhere })).toEqual({ reason: 'changed' })
    expect(sessionHistory).not.toHaveBeenCalled()
    expect(start).not.toHaveBeenCalled()
  })

  it('zu einem Chat, in den das Handy selbst schreibt', async () => {
    const { begin, native, chats } = await outside()
    expect(await begin({ source: { session: native, parts: all } })).toEqual({ reason: 'changed' })
    expect(chats()).toEqual([])
  })

  it.each(['unbekannt', 'archiviert', 'ausgeblendet', 'beendet'])('wenn die Vorlage %s ist', async (how) => {
    const { begin, id, rows, sessionHistory, chats } = await outside()
    if (how === 'archiviert') rows[0]!.archived = true
    if (how === 'ausgeblendet') rows.length = 0
    if (how === 'beendet') rows[0]!.status = 'ended'
    sessionHistory.mockClear()
    const session = how === 'unbekannt' ? crypto.randomUUID() : id
    // Auch ohne gewählten Teil: Dann stünde nichts aus ihr im Chat, er gälte aber als ihre Fortsetzung.
    for (const parts of [all, { ask: false, latest: false, files: false }])
      expect(await begin({ source: { session, parts } })).toEqual({ reason: 'no-history' })
    expect(sessionHistory).not.toHaveBeenCalled()
    expect(chats()).toEqual([])
  })

  it('wenn die Vorlage ausgeblendet wird, während der Rechner sie liest', async () => {
    const { begin, rows, sessionHistory, chats } = await outside()
    sessionHistory.mockImplementationOnce(async () => {
      rows.length = 0
      return { value: history }
    })
    expect(await begin()).toEqual({ reason: 'no-history' })
    expect(chats()).toEqual([])
  })

  it('ohne lesbaren Verlauf; nur eine Datei, die gerade wuchs, liest er ein zweites Mal', async () => {
    const { begin, sessionHistory, chats, create } = await outside()
    for (const reason of ['missing', 'unreadable'] as const) {
      sessionHistory.mockClear()
      sessionHistory.mockResolvedValueOnce({ reason })
      expect(await begin({ folder: 'worktree' })).toEqual({ reason: 'no-history' })
      expect(sessionHistory).toHaveBeenCalledTimes(1)
    }
    expect([chats(), create.mock.calls]).toEqual([[], []])
    sessionHistory.mockResolvedValueOnce({ reason: 'changed' }).mockResolvedValueOnce({ value: history })
    expect(await begin()).toHaveProperty('row')
  })
})

describe('Weg in den neuen Chat', () => {
  it('nennt das Projekt nur für eine fremde Session eines offenen Projekts', async () => {
    const { chat, id, native, windows, other: page } = await outside()
    const projects = chat.starts.projects().map((project) => project.id)
    expect(projects).toContain((await chat.read(id))?.continueIn)
    expect(await chat.read(native)).not.toHaveProperty('continueIn')
    windows.splice(windows.indexOf(page), 1)
    await chat.list()
    const closed = await chat.read(id)
    expect(closed).toMatchObject({ closed: true })
    expect(closed).not.toHaveProperty('continueIn')
  })

  it('nimmt über den Server nur Kennung und Teile an, keinen Text', async () => {
    const { chat, id, order, start } = await outside()
    const phone = await route(chat)
    const shown = await phone.read(id)
    expect(shown.continueIn).toBeDefined()
    const source = { session: id, parts: all }
    expect(await phone.post('/start', order({ source: { ...source, text: 'Verlauf' } as typeof source }))).toBe(400)
    expect(start).not.toHaveBeenCalled()
    expect(await phone.post('/start', order())).toBe(200)
    expect(start).toHaveBeenCalledOnce()
  })
})
