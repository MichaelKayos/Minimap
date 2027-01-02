/** Berichte auf dem Handy (remote-control/143): was der Hauptprozess selbst prüft. Die Erweiterung ist nachgestellt. */
import { describe, expect, it, vi } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { remotePages } from '@src/main/device-sessions/pages'
import { projectReferences } from '@src/main/device-sessions/references'
import { fakeClock } from '@tests/fakes/clock'

type Pages = ImplOf<'agent-pages', 'main'>
const session = crypto.randomUUID() as SessionId
const root = absolutePath('/shop')
const tree = absolutePath('/shop-tree')
const glance = {
  ...{ id: 'stand', title: 'Stand', purpose: 'report' as const, session },
  ...{ createdAt: 900_000, changedAt: 940_000, revised: true, savedAt: [900_000, 940_000] }
}
const older = { ...glance, id: 'alt', title: 'Alt', changedAt: 910_000, revised: false, session: 'andere' }
const report = {
  ...{ title: 'Stand', revision: 'r1' },
  summary: 'shop/7 und #12, dazu shop/8, #99 und https://example.org/shop/7',
  findings: []
}

function computer() {
  const open = [{ name: 'shop', path: root }]
  const id = crypto.randomUUID() as string
  const state = { current: true, on: true, folder: tree }
  const list = vi.fn<Pages['list']>(async () => ({ value: { access: 'on', pages: [older, glance], gone: [] } }))
  const read = vi.fn<Pages['read']>(async ({ id: page }) =>
    page === 'stand'
      ? { value: { page: glance, folder: state.folder, report } }
      : page === 'entwurf'
        ? { value: { page: { ...glance, id: page }, folder: state.folder, drawn: { version: 3, entry: 'index.html' } } }
        : { reason: 'missing' }
  )
  const file = vi.fn<Pages['file']>(async () => ({ value: { data: new Uint8Array([1]), type: 'text/css' } }))
  const allow = vi.fn<Pages['allow']>(async ({ on }) => ({ value: { access: on ? 'on' : 'off' } }))
  /** Je Ordner die Tickets im Bereich `shop`. */
  const tickets = new Map<string, string[]>([[tree, ['07-kasse.md']]])
  const files = {
    list: vi.fn(async (folder: string, entry: string) =>
      entry === '.scratch/shop/issues'
        ? (tickets.get(folder) ?? []).map((name) => ({ name, kind: 'file' }))
        : { reason: 'missing' }
    ),
    readText: vi.fn(async (_folder: string, _entry: string) => ({
      text: '---\nstage: build\n---\n\n# 07: Kasse\n\nInhalt',
      version: 'v'
    }))
  }
  const pull = { id: 'p12', number: 12, project: 'shop' }
  const emit = { changed: (_event: { name: string }) => {} }
  const { now } = fakeClock(1_000_000)
  const pullsIn = async () => new Map([['p12', pull]])
  const parts = { files, pullsIn, repositoryOf: undefined, now } as unknown as Parameters<typeof projectReferences>[0]
  const pages = remotePages({
    source: () => (state.on ? { list, read, file, allow } : undefined),
    files,
    events: { every: (heard: typeof emit.changed) => ((emit.changed = heard), () => {}) },
    remote: { openProjects: () => [...open], isOpen: (path: string) => open.some((one) => one.path === path) },
    projects: { idOf: () => id, projectOf: (asked: string) => (asked === id ? open[0] : undefined) },
    references: projectReferences(parts),
    linkedTo: async (folder: string, ticket: string) => (folder === root && ticket === 'shop/07' ? ['chat'] : []),
    current: () => state.current,
    now
  } as unknown as Parameters<typeof remotePages>[0])
  return { pages, open, state, id, list, read, file, allow, files, tickets, emit }
}

describe('Berichte', () => {
  it('nennt alle eines Projekts, die zuletzt geänderten zuerst, ohne Pfade', async () => {
    const { pages, id } = computer()
    const list = await pages.list()
    expect(list).toEqual({
      rows: [
        { id: 'stand', title: 'Stand', purpose: 'report', project: 'shop', changedMs: 60_000, revised: true },
        { id: 'alt', title: 'Alt', purpose: 'report', project: 'shop', changedMs: 90_000 }
      ],
      projects: [{ id, name: 'shop', access: 'on' }]
    })
    expect(JSON.stringify(list)).not.toContain('/shop')
  })

  it('gibt nur aus offenen Projekten und nur bei laufender Freigabe etwas her', async () => {
    const { pages, open, state } = computer()
    state.current = false
    expect(await pages.list()).toEqual({ rows: [], projects: [] })
    expect(await pages.read('stand')).toBeUndefined()
    state.current = true
    open.length = 0
    expect(await pages.list()).toEqual({ rows: [], projects: [] })
    expect(await pages.read('stand')).toBeUndefined()
  })

  it('schickt nichts, wenn das Projekt während des Lesens schließt', async () => {
    const { pages, open, files } = computer()
    files.list.mockImplementationOnce(async () => {
      open.length = 0
      return []
    })
    expect(await pages.read('stand')).toBeUndefined()
  })

  it('verweist nur auf Tickets und Pull Requests, die es im Projekt gibt', async () => {
    const { pages } = computer()
    const page = await pages.read('stand')
    expect(page).toMatchObject({ report })
    expect(page && 'links' in page && page.links).toEqual({
      'shop/7': { kind: 'ticket', ticket: 'shop/07' },
      '#12': { kind: 'pull', pull: { id: 'p12', number: 12, project: 'shop' } }
    })
  })

  it('liest ein genanntes Ticket, zuerst im Ordner des Laufs, dann im Projekt', async () => {
    const { pages, files, tickets } = computer()
    expect(await pages.ticket('stand', 'shop/7')).toEqual({
      ...{ ticket: 'shop/7', title: '07: Kasse', text: 'Inhalt' },
      sessions: ['chat']
    })
    expect(files.readText.mock.calls[0]?.slice(0, 2)).toEqual([tree, '.scratch/shop/issues/07-kasse.md'])
    tickets.set(root, ['07-kasse.md'])
    tickets.delete(tree)
    await pages.ticket('stand', 'shop/7')
    expect(files.readText.mock.calls[1]?.slice(0, 2)).toEqual([root, '.scratch/shop/issues/07-kasse.md'])
  })

  it('liest kein Ticket, das der Bericht nicht nennt', async () => {
    const { pages, files, tickets } = computer()
    tickets.set(tree, ['07-kasse.md', '09-geheim.md'])
    expect(await pages.ticket('stand', 'shop/9')).toBeUndefined()
    expect(await pages.ticket('alt', 'shop/7')).toBeUndefined()
    expect(files.readText).not.toHaveBeenCalled()
  })

  it('ändert die Erlaubnis nur für ein offenes Projekt und mit dem Recht dazu', async () => {
    const { pages, id, allow } = computer()
    expect(await pages.allow({ project: id, on: false }, () => false)).toEqual({ reason: 'missing' })
    expect(await pages.allow({ project: crypto.randomUUID(), on: false }, () => true)).toEqual({ reason: 'missing' })
    expect(allow).not.toHaveBeenCalled()
    expect(await pages.allow({ project: id, on: false }, () => true)).toEqual({})
    expect(allow).toHaveBeenCalledExactlyOnceWith({ root, on: false })
  })

  it('sagt, wenn die Erweiterung fehlt', async () => {
    const { pages, id, state } = computer()
    state.on = false
    expect(await pages.read('stand')).toEqual({ reason: 'unavailable' })
    expect(await pages.allow({ project: id, on: true }, () => true)).toEqual({ reason: 'unavailable' })
  })

  it('kennt die Seiten eines Chats und meldet Änderungen', async () => {
    const { pages, emit } = computer()
    const own = await pages.ofChat({ path: root, name: 'shop' }, session)
    expect(own).toMatchObject([{ createdAt: 900_000, page: { id: 'stand' } }])
    const changed = vi.fn()
    pages.onChanged(changed)
    emit.changed({ name: 'interactions.changed' })
    emit.changed({ name: 'git.head-moved' })
    expect(changed).toHaveBeenCalledOnce()
  })

  it('nennt im Chat, was die Frist entfernt hat, ohne Titel, und in der Liste nur die Frist (remote-control/256)', async () => {
    const { pages, list } = computer()
    const remains = { id: 'weg', purpose: 'report' as const, session, createdAt: 700_000, savedAt: [700_000, 710_000] }
    const others = { ...remains, id: 'fremd', session: 'andere' }
    list.mockResolvedValue({
      value: { access: 'on', pages: [glance], gone: [remains, others], retention: '30-days' }
    })
    const own = await pages.ofChat({ path: root, name: 'shop' }, session)
    expect(own.map(({ page }) => [page.id, page.gone])).toEqual([
      ['stand', undefined],
      ['weg', true]
    ])
    expect(own[1]).toMatchObject({ createdAt: 700_000, savedAt: [], page: { title: '' } })
    const listed = await pages.list()
    expect(listed.retention).toBe('30-days')
    expect(listed.rows.map((row) => row.id)).toEqual(['stand'])
  })

  it('fehlt, solange das Projekt zu ist, und meldet sich, wenn es aufgeht', async () => {
    const { pages, emit, open } = computer()
    const project = open.pop()!
    expect(await pages.ofChat(project, session)).toEqual([])
    const changed = vi.fn()
    pages.onChanged(changed)
    open.push(project)
    emit.changed({ name: 'environment.opened' })
    expect(changed).toHaveBeenCalledOnce()
    expect(await pages.ofChat(project, session)).toHaveLength(1)
  })
})

describe('Eigene Seite zum Ansehen (remote-control/144)', () => {
  it('nennt Fassung und Einstieg, keinen Pfad des Rechners', async () => {
    const { pages } = computer()
    const read = await pages.read('entwurf')
    expect(read).toMatchObject({ drawn: { version: 3, entry: 'index.html' } })
    expect(JSON.stringify(read)).not.toContain('/shop')
  })

  it('holt eine Datei nur aus einem offenen Projekt und nur bei laufender Freigabe', async () => {
    const { pages, open, state, file } = computer()
    expect(await pages.file('entwurf', 3, 'app.css')).toEqual({ data: new Uint8Array([1]), type: 'text/css' })
    expect(file).toHaveBeenCalledExactlyOnceWith({ root, id: 'entwurf', version: 3, file: 'app.css' })
    expect(await pages.file('fremd', 3, 'app.css')).toBeUndefined()
    state.current = false
    expect(await pages.file('entwurf', 3, 'app.css')).toBeUndefined()
    state.current = true
    open.length = 0
    expect(await pages.file('entwurf', 3, 'app.css')).toBeUndefined()
    expect(file).toHaveBeenCalledOnce()
  })
})

describe('ist der Ordner geschlossen (398)', () => {
  it('geben auch Datei, Ticket und Chat nichts her', async () => {
    const { pages, open, files, file } = computer()
    open.length = 0
    expect(await pages.file('entwurf', 3, 'index.html')).toBeUndefined()
    expect(await pages.ticket('stand', 'shop/7')).toBeUndefined()
    expect(await pages.ofChat({ path: root, name: 'shop' }, session)).toEqual([])
    expect(file).not.toHaveBeenCalled()
    expect(files.readText).not.toHaveBeenCalled()
  })

  it('auch nicht, wenn er während des Lesens schließt', async () => {
    const { pages, open, list, file, files } = computer()
    const closing = <T>(value: T) => {
      open.length = 0
      return Promise.resolve(value)
    }
    const again = () => void open.push({ name: 'shop', path: root })
    file.mockImplementationOnce(() => closing({ value: { data: new Uint8Array([1]), type: 'text/css' } }))
    expect(await pages.file('entwurf', 3, 'index.html')).toBeUndefined()
    again()
    files.readText.mockImplementationOnce(() => closing({ text: '# 07: Kasse', version: 'v' }))
    expect(await pages.ticket('stand', 'shop/7')).toBeUndefined()
    again()
    list.mockImplementationOnce(() => closing({ value: { access: 'on', pages: [glance], gone: [] } }))
    expect(await pages.ofChat({ path: root, name: 'shop' }, session)).toEqual([])
  })
})
