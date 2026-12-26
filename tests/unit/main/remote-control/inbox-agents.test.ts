/** Inbox und Agenten auf dem Handy (remote-control/80, 81): was der Hauptprozess selbst prüft. Die Erweiterung ist nachgestellt. */
import { describe, expect, it, vi } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import { absolutePath } from '@src/shared/brands'
import { remoteAgents } from '@src/main/remote-control/agents'
import { remoteInbox } from '@src/main/remote-control/inbox'
import { fakeClock } from '@tests/fakes/clock'

type Chats = ImplOf<'inbox-chats', 'main'>
type Profiles = ImplOf<'agent-profiles', 'main'>
const chatId = crypto.randomUUID()
const contacts = [{ address: 'agent:reviewer', name: 'Reviewer' }]
const glance = { id: chatId, title: 'Review', agents: ['Reviewer'], updatedAt: 940_000, excerpt: 'Fertig.' }

/** `/shop` und seine Arbeitskopie `/shop-kopie` teilen sich eine Inbox. */
function computer() {
  const open = ['/shop', '/shop-kopie', '/blog'].map((path) => ({ name: path.slice(1), path: absolutePath(path) }))
  const ids = new Map(open.map(({ path }) => [path, crypto.randomUUID() as string]))
  const state = { on: true, current: true }
  const clock = fakeClock(1_000_000)
  const inboxOf = (root: string) => (root === '/blog' ? 'blog' : 'shop')
  const listChats = vi.fn<Chats['list']>(async ({ root }) => ({
    value: { inbox: inboxOf(root), rows: root === '/blog' ? [] : [glance], contacts }
  }))
  const readChat = vi.fn<Chats['read']>(async () => ({
    value: { glance, messages: [{ id: 'm', at: 990_000, body: 'Fertig.' }], earlier: 0, orders: [], contacts }
  }))
  const act = vi.fn<Chats['act']>(async () => ({ value: { chat: chatId } }))
  const listAgents = vi.fn<Profiles['list']>(async ({ root }) => ({
    value: { inbox: inboxOf(root), agents: [], broken: [], templates: [] }
  }))
  const readAgent = vi.fn<Profiles['read']>(async () => ({ value: { version: 'v1', fields: editableProfile() } }))
  const save = vi.fn<Profiles['save']>(async () => ({ value: { id: 'tester' } }))
  const approve = vi.fn<Profiles['approve']>(async () => ({ value: true }))
  const parts = {
    remote: {
      openProjects: () => [...open],
      isOpen: (path: string) => open.some((project) => project.path === path)
    },
    projects: {
      idOf: (path: (typeof open)[number]['path']) => ids.get(path),
      projectOf: (id: string) => open.find(({ path }) => ids.get(path) === id)
    },
    current: () => state.current
  } as unknown as Omit<Parameters<typeof remoteAgents>[0], 'source'>
  const inbox = remoteInbox({
    ...parts,
    source: () => (state.on ? { list: listChats, read: readChat, act } : undefined),
    now: clock.now
  })
  const agents = remoteAgents({
    ...parts,
    source: () => (state.on ? { list: listAgents, read: readAgent, save, approve } : undefined)
  })
  const idOf = (path: string) => ids.get(absolutePath(path))!
  return { inbox, agents, open, state, idOf, listChats, readChat, act, listAgents, readAgent, save, approve }
}
const send = { kind: 'send', chat: chatId, to: 'agent:reviewer', body: 'Danke' } as const
const begin = { kind: 'begin', to: 'agent:reviewer', body: 'Hallo' } as const
const request = crypto.randomUUID()

describe('Inbox', () => {
  it('nennt jede Unterhaltung einmal, mit Dauer statt Zeitpunkt und ohne Pfade', async () => {
    const { inbox, idOf } = computer()
    const list = await inbox.list()
    expect(list.rows).toEqual([
      { id: chatId, title: 'Review', agents: ['Reviewer'], excerpt: 'Fertig.', project: 'shop', quietMs: 60_000 }
    ])
    expect(list.projects).toEqual([
      { id: idOf('/shop'), name: 'shop', contacts },
      { id: idOf('/blog'), name: 'blog', contacts }
    ])
    expect(JSON.stringify([list, await inbox.read(chatId)])).not.toMatch(/"\/|updatedAt/)
  })

  it('nennt ein Projekt ohne Empfänger, wenn sich seine Inbox nicht lesen lässt', async () => {
    const { inbox, listChats } = computer()
    listChats.mockRejectedValue(new Error('kaputt'))
    const { rows, projects } = await inbox.list()
    expect(rows).toEqual([])
    expect(projects.map(({ contacts: found }) => found)).toEqual([undefined, undefined, undefined])
  })

  it('findet die Unterhaltung über die andere Arbeitskopie, wenn die erste zugeht, sonst nicht mehr', async () => {
    const { inbox, open, readChat } = computer()
    await inbox.list()
    open.shift()
    // Die Arbeitskopie heißt anders, die Unterhaltung ist dieselbe.
    expect(await inbox.read(chatId)).toMatchObject({ row: { project: 'shop-kopie' } })
    expect(readChat).toHaveBeenLastCalledWith({ root: '/shop-kopie', id: chatId })
    open.shift()
    expect(await inbox.read(chatId)).toBeUndefined()
  })

  it('unterscheidet weg von gerade nicht lesbar', async () => {
    const { inbox, readChat } = computer()
    readChat.mockResolvedValueOnce({ reason: 'missing' })
    expect(await inbox.read(chatId)).toBeUndefined()
    readChat.mockRejectedValueOnce(new Error('kaputt'))
    expect(await inbox.read(chatId)).toEqual({ reason: 'unavailable' })
  })

  it('schreibt nur in offene Projekte, mit der Kennung des Auftrags, und liest danach neu', async () => {
    const { inbox, act, idOf, listChats } = computer()
    await inbox.list()
    const reads = listChats.mock.calls.length
    expect(await inbox.act({ request, move: send }, () => true)).toEqual({ chat: chatId })
    expect(act).toHaveBeenCalledExactlyOnceWith({ root: '/shop', key: request, move: send })
    await inbox.list()
    expect(listChats.mock.calls.length).toBeGreaterThan(reads)
    expect(await inbox.act({ request, project: idOf('/blog'), move: begin }, () => true)).toEqual({ chat: chatId })
    expect(act).toHaveBeenLastCalledWith({ root: '/blog', key: request, move: begin })
    act.mockClear()
    expect(await inbox.act({ request, move: begin }, () => true)).toEqual({ reason: 'missing' })
    expect(await inbox.act({ request, project: crypto.randomUUID(), move: begin }, () => true)).toEqual({
      reason: 'missing'
    })
    expect(act).not.toHaveBeenCalled()
  })

  it('schreibt nichts, wenn das Recht beim Suchen entzogen wurde, und nennt einen Abriss unklar', async () => {
    const { inbox, act } = computer()
    expect(await inbox.act({ request, move: send }, () => false)).toEqual({ reason: 'missing' })
    expect(act).not.toHaveBeenCalled()
    act.mockRejectedValueOnce(new Error('kaputt'))
    expect(await inbox.act({ request, move: send }, () => true)).toEqual({ reason: 'uncertain' })
  })

  it('bietet ohne die Erweiterung oder nach dem Beenden nichts an', async () => {
    const { inbox, agents, state } = computer()
    state.on = false
    expect([inbox.available(), agents.available()]).toEqual([false, false])
    expect(await inbox.list()).toEqual({ rows: [], projects: [] })
    expect(await agents.list()).toEqual([])
    state.on = true
    state.current = false
    expect([inbox.available(), agents.available()]).toEqual([false, false])
  })
})

describe('Agenten', () => {
  it('nennt je Projekt einmal seine Agenten und sagt, wo sie sich nicht lesen ließen', async () => {
    const { agents, listAgents, idOf } = computer()
    const team = { agents: [], broken: [], templates: [] }
    expect(await agents.list()).toEqual([
      { id: idOf('/shop'), name: 'shop', team },
      { id: idOf('/blog'), name: 'blog', team }
    ])
    listAgents.mockResolvedValue({ reason: 'unavailable' })
    expect((await agents.list()).every(({ team: found }) => found === undefined)).toBe(true)
  })

  it('liest nur aus offenen Projekten und nennt, warum es nicht ging', async () => {
    const { agents, readAgent, idOf, open } = computer()
    const shop = idOf('/shop')
    expect(await agents.read(shop, 'tester')).toMatchObject({ version: 'v1' })
    readAgent.mockResolvedValueOnce({ reason: 'missing' })
    expect(await agents.read(shop, 'tester')).toBeUndefined()
    readAgent.mockResolvedValueOnce({ reason: 'invalid' })
    expect(await agents.read(shop, 'tester')).toEqual({ reason: 'invalid' })
    open.splice(0)
    readAgent.mockClear()
    expect(await agents.read(shop, 'tester')).toBeUndefined()
    expect(readAgent).not.toHaveBeenCalled()
  })

  it('speichert und gibt frei, aber nur mit Recht und offenem Projekt', async () => {
    const { agents, save, approve, idOf } = computer()
    const project = idOf('/shop')
    const write = { kind: 'new', fields: { ...editableProfile(), name: 'Tester' } } as const
    const order = { kind: 'save', request, project, write, confirmed: false } as const
    expect(await agents.order(order, () => false)).toEqual({ reason: 'missing' })
    expect(await agents.order({ ...order, project: crypto.randomUUID() }, () => true)).toEqual({ reason: 'missing' })
    expect(save).not.toHaveBeenCalled()
    expect(await agents.order(order, () => true)).toEqual({ id: 'tester' })
    save.mockResolvedValueOnce({ value: { confirm: true } })
    expect(await agents.order(order, () => true)).toEqual({ confirm: true })
    save.mockRejectedValueOnce(new Error('kaputt'))
    expect(await agents.order(order, () => true)).toEqual({ reason: 'uncertain' })
    const release = { kind: 'approve', request, project, id: 'tester', token: 't' } as const
    expect(await agents.order(release, () => true)).toEqual({ id: 'tester' })
    expect(approve).toHaveBeenCalledExactlyOnceWith({ root: '/shop', id: 'tester', token: 't' })
  })
})
