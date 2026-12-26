/** Der Gesprächsbaum vom Handy (remote-control/67, 68): abzweigen, zusammenführen, stehen bleiben und archivieren. */
import { expect, it, vi } from 'vitest'
import { ideaTask } from '@src/shared/prompts/idea'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { RemoteRow, RemoteStart } from '@src/shared/remote'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { absolutePath } from '@src/shared/brands'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { root, shared, startable } from './computer'

async function share() {
  const provider = fakeNativeProvider('wait')
  provider.capabilities = async () => ({ value: startable })
  const start = vi.spyOn(provider, 'start')
  const folders = fakeNativeFolders()
  folders.list = async () => ({
    value: ['/root', '/root/tree'].map((path) => ({ path: absolutePath(path), key: absolutePath(path), busy: false }))
  })
  folders.claim = async (_root, key) => ({
    value: { path: absolutePath(key ?? root), key: key ?? root, dispose: () => {} }
  })
  const parts = await shared({ provider, folders })
  parts.sources.start.worktrees.create = async () => ({ path: '/root/tree', branch: 'idee' })
  const { starts } = parts.chat
  const project = starts.projects()[0]!.id
  const order: RemoteStart = {
    request: crypto.randomUUID(),
    project,
    provider: 'fake',
    model: 'm',
    effort: null,
    profile: 'ask-first',
    folder: 'main',
    prompt: 'Was ist offen?'
  }
  const attempt = (part: Partial<RemoteStart> = {}) =>
    starts.start({ ...order, request: crypto.randomUUID(), ...part }, () => true)
  const begin = async (part: Partial<RemoteStart> = {}) => {
    const started = await attempt(part)
    if ('reason' in started) throw new Error(started.reason)
    return started.row
  }
  /** Die Session des letzten Auftrags. */
  const latest = () => start.mock.lastCall![0]
  const end = (text: string) => {
    const { runId, sessionId } = latest()
    // Der Testanbieter hat schon gegrüßt; die Antwort schließt daran an.
    provider.report(sessionId, { kind: 'text-delta', runId, text: `, ${text}` })
    provider.report(sessionId, { kind: 'completed', runId })
  }
  /** Beginnt einen Chat, und der Agent antwortet. */
  const talk = async (prompt: string, answer: string, part: Partial<RemoteStart> = {}) => {
    const row = await begin({ prompt, ...part })
    end(answer)
    return row
  }
  const from = (row: RemoteRow, prompt: string, turn?: string): Partial<RemoteStart> => ({
    folder: 'branch',
    prompt,
    branches: [{ session: row.id, ...(turn && { turn }) }]
  })
  const read = async (row: RemoteRow) => (await parts.chat.read(row.id))!
  const texts = async (row: RemoteRow) =>
    (await read(row)).history!.entries.map((entry) => (entry.kind === 'message' ? entry.text : entry.name))
  const send = async (row: RemoteRow, prompt: string) => parts.chat.send(row.id, prompt, (await read(row)).sequence)
  return { ...parts, provider, start, project, order, attempt, begin, latest, end, talk, from, read, texts, send }
}

it('beginnt jede Nachricht als eigenen Baum und zeigt nur die Worte des Nutzers', async () => {
  const { begin, end, latest, project, texts } = await share()
  const first = await begin()
  expect(first).toMatchObject({ title: 'Was ist offen?', projectId: project, status: 'running' })
  expect(first.origins).toBeUndefined()
  expect(latest().prompt).toMatch(/^Was ist offen\?\n\nSo ist dieses Gespräch gemeint/)
  end('Nichts.')
  const second = await begin({ prompt: 'Etwas anderes' })
  expect(second.id).not.toBe(first.id)
  expect(await texts(first)).toEqual(['Was ist offen?', 'Hallo, Nichts.'])
})

it('gibt einem Zweig das ganze Gespräch mit und lässt den Vorgänger, wie er ist', async () => {
  const { chat, end, from, latest, read, send, talk, texts } = await share()
  const idea = await talk('Export bauen', 'Als Tabelle.')
  await send(idea, 'Für wen?')
  end('Für das Steuerbüro.')
  const branch = await talk('Und DATEV?', 'Braucht Konten.', from(idea, 'Und DATEV?'))
  const { prompt, config } = latest()
  expect(prompt).toMatch(/^Und DATEV\?\n\nDieses Gespräch zweigt/)
  for (const said of [
    'Nutzer: Export bauen',
    'Agent: Hallo, Als Tabelle.',
    'Nutzer: Für wen?',
    'Agent: Hallo, Für das Steuerbüro.'
  ])
    expect(prompt).toContain(`> ${said}`)
  expect(config.cwd).toBe('/root')
  expect(await texts(branch)).toEqual([
    'Export bauen',
    'Hallo, Als Tabelle.',
    'Für wen?',
    'Hallo, Für das Steuerbüro.',
    'Und DATEV?',
    'Hallo, Braucht Konten.'
  ])
  const { history } = await read(branch)
  expect(history).toMatchObject({ own: 4, turns: [{ at: 2 }, { at: 4 }, { at: 6 }] })
  expect((await read(idea)).history?.own).toBeUndefined()
  expect(await texts(idea)).toHaveLength(4)
  const rows = await chat.list()
  expect(rows.find(({ id }) => id === branch.id)).toMatchObject({
    title: 'Und DATEV?',
    gist: 'Hallo, Braucht Konten.',
    origins: [{ session: idea.id, turn: history!.turns![1]!.turn }]
  })
})

it('zweigt ab einer früheren Antwort ab, auch wenn sie dem Vorgänger gehört', async () => {
  const { chat, end, from, latest, read, send, talk } = await share()
  const idea = await talk('Export bauen', 'Als Tabelle.')
  await send(idea, 'Für wen?')
  end('Für das Steuerbüro.')
  const branch = await talk('Und DATEV?', 'Braucht Konten.', from(idea, 'Und DATEV?'))
  const [first] = (await read(branch)).history!.turns!
  const early = await talk('Lieber als PDF', 'Geht auch.', from(branch, 'Lieber als PDF', first!.turn))
  expect(latest().prompt).toContain('> Agent: Hallo, Als Tabelle.')
  expect(latest().prompt).not.toContain('Steuerbüro')
  const row = (await chat.list()).find(({ id }) => id === early.id)
  expect(row?.origins).toEqual([{ session: idea.id, turn: first!.turn }])
})

it('nennt jedem Chat seinen Platz in der Folge ihrer Entstehung, auch wenn der erste zuletzt lief', async () => {
  const { chat, end, from, send, talk } = await share()
  const idea = await talk('Export bauen', 'Als Tabelle.')
  const one = await talk('Und DATEV?', 'Braucht Konten.', from(idea, 'Und DATEV?'))
  const two = await talk('Lieber als PDF', 'Geht auch.', from(idea, 'Lieber als PDF'))
  await send(idea, 'Für wen?')
  end('Für das Steuerbüro.')
  const rows = (await chat.list()).toSorted((a, b) => a.nth! - b.nth!)
  expect(rows.map(({ id }) => id)).toEqual([idea.id, one.id, two.id])
})

it('kennt im Lauf die Frage, aber nicht die halbe Antwort', async () => {
  const { begin, from, latest, provider, texts } = await share()
  const idea = await begin({ prompt: 'Export bauen' })
  const { runId, sessionId } = latest()
  provider.report(sessionId, { kind: 'text-delta', runId, text: 'Ich prüfe' })
  const branch = await begin(from(idea, 'Und DATEV?'))
  expect(latest().prompt).toContain('> Nutzer: Export bauen')
  expect(latest().prompt).not.toContain('Ich prüfe')
  expect(await texts(branch)).toEqual(['Und DATEV?', 'Hallo'])
  expect(await texts(idea)).toEqual(['Export bauen', 'HalloIch prüfe'])
})

it('erbt „Alles erlauben“ nicht', async () => {
  const { chat, from, read, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  await chat.act({ id: idea.id, sequence: 0, decision: 'allow-all', on: true }, () => true)
  const branch = await talk('Und DATEV?', 'Ja.', from(idea, 'Und DATEV?'))
  expect((await read(idea)).allowsAll).toBe(true)
  expect((await read(branch)).allowsAll).toBe(false)
})

it('führt Zweige zu einer Idee zusammen und nennt Gemeinsames nur einmal', async () => {
  const { chat, from, latest, sessions, talk, texts } = await share()
  const idea = await talk('Export bauen', 'Als Tabelle.')
  const one = await talk('Und DATEV?', 'Braucht Konten.', from(idea, 'Und DATEV?'))
  const two = await talk('Per Mail?', 'Später.', from(idea, 'Per Mail?'))
  const branches = [{ session: one.id }, { session: two.id }]
  const concept = await talk('Mach daraus ein Konzept', 'Steht.', { folder: 'idea', branches })
  const { prompt, config } = latest()
  expect(prompt.split('> Agent: Hallo, Als Tabelle.')).toHaveLength(2)
  expect(prompt).toContain('> Agent: Hallo, Braucht Konten.')
  expect(prompt).toContain('> Agent: Hallo, Später.')
  expect(prompt).toContain('So wird aus der Idee oben ein Vorhaben')
  expect(config.cwd).toBe('/root/tree')
  expect(await texts(concept)).toEqual(['Mach daraus ein Konzept', 'Hallo, Steht.'])
  const row = (await chat.list()).find(({ id }) => id === concept.id)
  expect(row?.idea).toBeDefined()
  expect(row?.origins?.map(({ session }) => session)).toEqual([one.id, two.id])
  // Es steht für sich: Mit den Zweigen geht es nicht ins Archiv.
  expect(await chat.act({ id: idea.id, sequence: 0, decision: 'archive' }, () => true)).toEqual({ value: true })
  expect((await chat.list()).map(({ id }) => id)).toEqual([concept.id])
  expect(sessions.overview.list(root).sessions.filter(({ archived }) => archived)).toHaveLength(3)
})

it('nimmt keine Zweige aus einem anderen Projekt, ohne Stelle oder mit einem falschen Ort', async () => {
  const { attempt, chat, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  const other = chat.starts.projects().find(({ name }) => name && name !== idea.project)
  const branches = [{ session: idea.id }]
  const refused = { reason: 'changed' }
  if (other) expect(await attempt({ project: other.id, folder: 'main', branches })).toEqual(refused)
  expect(await attempt({ folder: 'branch' })).toEqual(refused)
  expect(await attempt({ folder: 'branch', branches: [...branches, ...branches] })).toEqual(refused)
  expect(await attempt({ folder: 'branch', branches: [{ session: idea.id, turn: 'fehlt' }] })).toEqual(refused)
  expect(await attempt({ folder: 'branch', branches: [{ session: crypto.randomUUID() }] })).toEqual(refused)
})

it('bleibt nach dem Ende stehen und geht mit der nächsten Nachricht weiter', async () => {
  const { chat, latest, provider, read, send, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  await provider.close(latest().sessionId)
  expect((await chat.list()).find(({ id }) => id === idea.id)).toMatchObject({ status: 'free' })
  expect(await read(idea)).toMatchObject({ writable: true, restarts: true })
  expect(await send(idea, 'Weiter')).toEqual({ value: true })
  expect(latest().prompt).toBe('Weiter')
})

it('geht nach einem Abriss mit der nächsten Nachricht weiter', async () => {
  const { begin, chat, latest, provider, read } = await share()
  const { id } = await begin()
  provider.report(latest().sessionId, { kind: 'connection-lost' })
  const view = await read({ id } as RemoteRow)
  expect(view).toMatchObject({ writable: true, restarts: true, ending: { kind: 'unknown' } })
  await vi.waitFor(async () => expect(await chat.send(id, 'Weiter', view.sequence)).toEqual({ value: true }))
  expect(latest().prompt).toBe('Weiter')
})

it('archiviert nichts, solange im Zweig jemand arbeitet', async () => {
  const { begin, chat, from, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  await begin(from(idea, 'Und DATEV?'))
  expect(await chat.act({ id: idea.id, sequence: 0, decision: 'archive' }, () => true)).toEqual({ reason: 'busy' })
  expect(await chat.list()).toHaveLength(2)
})

it('zeigt einen früheren Hauptchat und was aus ihm abzweigte als gewöhnliche Chats', async () => {
  const { chat, sessions, start, talk } = await share()
  const old = await talk('Hallo', 'Tag.')
  const later = await talk('Bau ihn', 'Gut.')
  const [first, second] = start.mock.calls.map(([{ sessionId }]) => sessions.find(root, sessionId))
  if (!first || !second || 'reason' in first || 'reason' in second) throw new Error('fehlt')
  Object.assign(first.value.entry, { main: true, title: 'Minimap', branch: undefined })
  const parentLink = { kind: 'handoff', id: 'a', sessionId: first.value.snapshot.sessionId }
  Object.assign(second.value.entry, { branch: undefined, parentLink })
  await first.value.close()
  const rows = await chat.list()
  expect(rows.find(({ id }) => id === old.id)).toMatchObject({ title: 'Minimap', status: 'free' })
  expect(rows.find(({ id }) => id === later.id)?.origins).toEqual([{ session: old.id }])
})

it('behält den Ursprung eines Zweigs auch, wenn er nicht als Baum begann', async () => {
  const { chat, from, latest, provider, sessions, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  const { sessionId } = latest()
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw new Error(found.reason)
  delete found.value.entry.branch
  const branch = await talk('Und DATEV?', 'Ja.', from(idea, 'Und DATEV?'))
  await provider.close(sessionId)
  const rows = await chat.list()
  expect(rows.find(({ id }) => id === idea.id)).toMatchObject({ status: 'free' })
  expect(rows.find(({ id }) => id === branch.id)?.origins).toMatchObject([{ session: idea.id }])
})

it('lässt beim Archivieren ein Konzept aus einem Chat und Zweige hinter Archiviertem stehen', async () => {
  const { chat, from, latest, sessions, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  const middle = await talk('Und DATEV?', 'Ja.', from(idea, 'Und DATEV?'))
  const { sessionId } = latest()
  const last = await talk('Und Lexware?', 'Auch.', from(middle, 'Und Lexware?'))
  const concept = await talk('Konzept', 'Steht.', { folder: 'idea', branches: [{ session: idea.id }] })
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw new Error(found.reason)
  await found.value.close()
  expect(sessions.archive(root, sessionId)).not.toHaveProperty('reason')
  await chat.list()
  expect(await chat.act({ id: idea.id, sequence: 0, decision: 'archive' }, () => true)).toEqual({ value: true })
  expect((await chat.list()).map(({ id }) => id).toSorted()).toEqual([last.id, concept.id].toSorted())
})

it('zählt einen Auftrag, den der Anbieter noch nicht begann, nicht als fertig', async () => {
  const { from, provider, read, send, start, talk } = await share()
  const idea = await talk('Export bauen', 'Gut.')
  let go = () => {}
  const begun = provider.start.bind(provider)
  start.mockImplementationOnce(async (input) => {
    await new Promise<void>((resolve) => (go = resolve))
    return begun(input)
  })
  const sent = send(idea, 'Für wen?')
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
  expect((await read(idea)).history?.turns).toHaveLength(1)
  const branch = talk('Und DATEV?', 'Ja.', from(idea, 'Und DATEV?'))
  const row = await branch
  go()
  await sent
  expect(row.origins).toHaveLength(1)
  expect((await read(row)).history).toMatchObject({ own: 2 })
})

it('trennt die Worte des Nutzers in beiden Sprachen vom Rahmen', () => {
  for (const language of ['de', 'en'] as const) {
    const texts = catalogueTexts(language)
    expect(ideaTask(`Hallo\n\n${texts('main.frame')}`, texts)).toBe('Hallo')
  }
})
