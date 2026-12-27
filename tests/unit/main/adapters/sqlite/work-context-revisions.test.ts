import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextRequest, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { EntryChange, Provenance } from '@src/shared/work-contexts/entries'

const facts = { kind: 'git', path: '/p/main', folder: 'f', anchor: 'g', anchorPath: '/p/main/.git' } as const
const ziel = { id: 'a0000000-0000-4000-8000-000000000001', section: 'notes', text: 'Ziel' }
const fensterA: Provenance = { origin: 'user', sourceSession: 'session-a' }
const agentB: Provenance = { origin: 'agent', author: 'Claude', sourceSession: 'session-b' }
const uuid = () => crypto.randomUUID()

/** Ein Fenster: eigene Verbindung auf dieselbe Datei. `after` greift nach dem Schreiben ein. */
function windowOn(path: string, after?: (request: WorkContextRequest, reply: unknown) => unknown) {
  const execute = workContextDatabase(path)
  let clock = 1000
  return workContextClient(
    async (request) => {
      const reply = execute(structuredClone(request))
      return after ? after(request, reply) : reply
    },
    () => clock++
  )
}
function value<T>(reply: { value: T } | { reason: string }): T {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}
const change = (base: number, changes: EntryChange[], provenance = fensterA, operationId = uuid()) => ({
  operationId,
  base,
  changes,
  provenance
})
const added = (text: string): EntryChange => ({ kind: 'add', entry: { id: uuid(), section: 'notes', text } })

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Revisionen, Konflikte und Entwürfe (Ticket 50)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  let a: WorkContextStore
  let b: WorkContextStore
  let projectId: string
  let id: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-revisionen-'))
    path = join(directory, 'work-contexts.sqlite')
    a = windowOn(path)
    b = windowOn(path)
    const bound = value(await a.bind(facts))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    id = value(
      await a.create(projectId, { operationId: uuid(), title: 'Stand', entries: [ziel], provenance: fensterA })
    ).id
  })
  afterEach(async () => {
    await Promise.all([a.close(), b.close()])
    await rm(directory, { force: true, recursive: true })
  })
  async function restarted() {
    await Promise.all([a.close(), b.close()])
    a = windowOn(path)
    return a
  }

  it('behält verschiedene Einträge zweier Fenster auf derselben Basis nach Neustart mit Herkunft', async () => {
    const eins = added('Test grün')
    const zwei = added('Entscheidung: SQLite')
    await a.update(projectId, id, change(1, [eins], fensterA))
    await b.update(projectId, id, change(1, [zwei], agentB))
    const after = await restarted()
    const context = value(await after.read(projectId, id))
    expect(context).toMatchObject({ revision: 3, conflicts: [] })
    expect(context.entries.map(({ text }) => text)).toEqual(['Ziel', 'Test grün', 'Entscheidung: SQLite'])
    expect(value(await after.history(projectId, id))).toEqual([
      expect.objectContaining({ revision: 1, origin: 'user', sourceSession: 'session-a', created: 1001 }),
      expect.objectContaining({ revision: 2, origin: 'user', sourceSession: 'session-a', created: 1002 }),
      { ...agentB, revision: 3, generation: expect.any(Number), operationId: expect.any(String), created: 1000 }
    ])
    expect(value(await after.revision(projectId, id, 2)).entries).toHaveLength(2)
  })
  it('sichert widersprüchliche Bearbeitungen mit beiden Fassungen und ihrer Herkunft', async () => {
    await a.update(projectId, id, change(1, [{ kind: 'edit', id: ziel.id, text: 'Ziel A' }]))
    await b.update(projectId, id, change(1, [{ kind: 'edit', id: ziel.id, text: 'Ziel B' }], agentB))
    const context = value(await (await restarted()).read(projectId, id))
    expect(context.entries).toEqual([{ ...ziel, text: 'Ziel A' }])
    expect(context.conflicts).toEqual([
      {
        id: expect.any(String),
        entryId: ziel.id,
        base: 1,
        revision: 3,
        kept: 2,
        current: 2,
        proposal: { kind: 'edit', text: 'Ziel B' },
        ...agentB,
        created: 1000
      }
    ])
  })
  it('sichert Löschen gegen Bearbeiten und Bearbeiten gegen Löschen', async () => {
    await a.update(projectId, id, change(1, [{ kind: 'remove', id: ziel.id }]))
    const edited = value(await b.update(projectId, id, change(1, [{ kind: 'edit', id: ziel.id, text: 'B' }], agentB)))
    expect(edited.entries).toEqual([])
    expect(edited.conflicts).toMatchObject([{ entryId: ziel.id, kept: 2, proposal: { kind: 'edit', text: 'B' } }])

    const second = value(
      await a.create(projectId, { operationId: uuid(), title: 'Zwei', entries: [ziel], provenance: fensterA })
    )
    await a.update(projectId, second.id, change(1, [{ kind: 'edit', id: ziel.id, text: 'A' }]))
    const removed = value(await b.update(projectId, second.id, change(1, [{ kind: 'remove', id: ziel.id }], agentB)))
    expect(removed.entries).toEqual([{ ...ziel, text: 'A' }])
    expect(removed.conflicts).toMatchObject([{ entryId: ziel.id, proposal: { kind: 'remove' }, author: 'Claude' }])
  })
  it('erhält einen offenen Entwurf bei fremder Änderung und führt ihn beim verzögerten Speichern zusammen', async () => {
    const draft = {
      id: uuid(),
      base: 1,
      operationId: uuid(),
      changes: [{ kind: 'edit', id: ziel.id, text: 'mein Ziel' }, added('neu')]
    }
    await a.saveDraft(projectId, id, draft as never)
    await b.update(projectId, id, change(1, [added('fremd')], agentB))
    await b.update(projectId, id, change(2, [{ kind: 'edit', id: ziel.id, text: 'fremdes Ziel' }], agentB))
    expect(value(await (await restarted()).drafts(projectId, id))).toEqual([{ ...draft, saved: expect.any(Number) }])
    const saved = value(
      await a.update(projectId, id, {
        ...change(1, draft.changes as EntryChange[], fensterA, draft.operationId),
        draftId: draft.id
      })
    )
    expect(saved.entries.map(({ text }) => text)).toEqual(['fremdes Ziel', 'fremd', 'neu'])
    expect(saved.conflicts).toMatchObject([
      { entryId: ziel.id, proposal: { kind: 'edit', text: 'mein Ziel' }, sourceSession: 'session-a' }
    ])
    expect(value(await a.drafts(projectId, id))).toEqual([])
  })
  it('lässt dieselbe Vorgangs-ID einmal wirken und weist abweichenden Inhalt ab', async () => {
    const once = change(1, [added('einmal')])
    const first = value(await a.update(projectId, id, once))
    await b.update(projectId, id, change(2, [added('danach')], agentB))
    // Die Wiederholung nennt eine veraltete Basis und wird dennoch weder Konflikt noch neue Revision.
    expect(value(await a.update(projectId, id, once))).toMatchObject({ revision: 3 })
    expect(await a.update(projectId, id, { ...once, changes: [added('anders')] })).toEqual({
      reason: 'operation-reused'
    })
    expect(value(await a.history(projectId, id))).toHaveLength(3)
    expect(first.revision).toBe(2)
    const creation = { operationId: uuid(), title: 'Neu', entries: [], provenance: fensterA }
    const made = value(await a.create(projectId, creation))
    expect(value(await b.create(projectId, creation)).id).toBe(made.id)
    expect(value(await a.list(projectId))).toHaveLength(2)
  })
  it('gleicht nach einem Fehler nach dem Schreiben ohne doppelte Revision ab', async () => {
    let lose = true
    const flaky = windowOn(path, (request, reply) => {
      if (request.op !== 'update' || !lose) return reply
      lose = false
      return { reason: 'storage' }
    })
    const draft = { id: uuid(), base: 1, operationId: uuid(), changes: [added('einmal')] }
    await flaky.saveDraft(projectId, id, draft)
    const once = { ...change(1, draft.changes, fensterA, draft.operationId), draftId: draft.id }
    expect(await flaky.update(projectId, id, once)).toEqual({ reason: 'storage' })
    // Wer die Antwort nicht bekam, sichert den Entwurf erneut; der Abgleich beendet ihn trotzdem.
    await flaky.saveDraft(projectId, id, draft)
    expect(value(await flaky.update(projectId, id, once))).toMatchObject({ revision: 2 })
    expect(value(await a.history(projectId, id))).toHaveLength(2)
    expect(value(await a.drafts(projectId, id))).toEqual([])
    await flaky.close()
  })
  it('verankert jede Änderung eines Entwurfs an der Fassung, die der Nutzer vor sich hatte', async () => {
    const fremd = added('fremd')
    await b.update(projectId, id, change(1, [fremd], agentB))
    await b.update(projectId, id, change(2, [{ kind: 'edit', id: ziel.id, text: 'Ziel B' }], agentB))
    // Der Entwurf begann auf Revision 1; den fremden Eintrag und das neue Ziel sah der Nutzer erst später.
    const fremdId = fremd.kind === 'add' ? fremd.entry.id : ''
    const changes: EntryChange[] = [
      { kind: 'edit', id: fremdId, text: 'fremd ergänzt', base: 2 },
      { kind: 'edit', id: ziel.id, text: 'Ziel B und mehr', base: 3 }
    ]
    const saved = value(await a.update(projectId, id, change(1, changes)))
    expect(saved.entries.map(({ text }) => text)).toEqual(['Ziel B und mehr', 'fremd ergänzt'])
    expect(saved.conflicts).toEqual([])
    expect(await a.update(projectId, id, change(1, [{ kind: 'remove', id: ziel.id, base: 9 }]))).toEqual({
      reason: 'invalid'
    })
  })
  it('lässt nach einem Absturz mitten im Schreiben die bestätigte Fassung lesbar', async () => {
    await a.saveDraft(projectId, id, { id: uuid(), base: 1, operationId: uuid(), changes: [added('Entwurf')] })
    await Promise.all([a.close(), b.close()])
    // Ein eigener Prozess schreibt mitten in einer Transaktion und wird hart beendet.
    const code = `const { DatabaseSync } = require('node:sqlite')
      const db = new DatabaseSync(process.argv[1])
      db.exec('BEGIN IMMEDIATE')
      db.exec("UPDATE entry_versions SET text='halb'")
      db.exec('DELETE FROM drafts')
      process.stdout.write('mitten')
      setInterval(() => {}, 1000)`
    const crash = spawn(process.execPath, ['-e', code, path], { stdio: ['ignore', 'pipe', 'inherit'] })
    await new Promise((resolve) => crash.stdout.once('data', resolve))
    const ended = new Promise((resolve) => crash.once('exit', resolve))
    crash.kill('SIGKILL')
    await ended
    a = windowOn(path)
    expect(value(await a.read(projectId, id)).entries).toEqual([ziel])
    expect(value(await a.drafts(projectId, id))).toHaveLength(1)
    b = windowOn(path)
  })
  it('lässt bei einem Speicherfehler nichts halb geschrieben und den Entwurf erhalten', async () => {
    const draft = { id: uuid(), base: 1, operationId: uuid(), changes: [added('Entwurf')] }
    await a.saveDraft(projectId, id, draft)
    // Beide Fenster sind offen, bevor der Fehler eingebaut wird: Beim Öffnen gälte er als fremdes Schema.
    await b.read(projectId, id)
    const raw = new DatabaseSync(path)
    raw.exec("CREATE TRIGGER fails BEFORE INSERT ON conflicts BEGIN SELECT RAISE(ABORT,'voll'); END")
    await a.update(projectId, id, change(1, [{ kind: 'edit', id: ziel.id, text: 'A' }]))
    const failed = await b.update(projectId, id, {
      ...change(1, [...draft.changes, { kind: 'edit', id: ziel.id, text: 'B' }], agentB, draft.operationId),
      draftId: draft.id
    })
    expect(failed).toEqual({ reason: 'storage' })
    raw.exec('DROP TRIGGER fails')
    raw.close()
    const after = await restarted()
    expect(value(await after.read(projectId, id))).toMatchObject({
      revision: 2,
      entries: [{ text: 'A' }],
      conflicts: []
    })
    expect(value(await after.history(projectId, id))).toHaveLength(2)
    expect(value(await after.drafts(projectId, id))).toMatchObject([{ id: draft.id }])
  })
  it('verwirft einen Entwurf nur ausdrücklich und nur im eigenen Stand', async () => {
    const draft = { id: uuid(), base: 1, operationId: uuid(), title: 'Neuer Titel', changes: [] }
    expect(value(await a.saveDraft(projectId, id, draft))).toEqual({ ...draft, saved: expect.any(Number) })
    const other = value(
      await a.create(projectId, { operationId: uuid(), title: 'Anderer', entries: [], provenance: fensterA })
    )
    expect(await a.saveDraft(projectId, other.id, draft)).toEqual({ reason: 'invalid' })
    expect(await a.saveDraft(projectId, id, { ...draft, base: 9 })).toEqual({ reason: 'invalid' })
    expect(await a.discardDraft(crypto.randomUUID(), id, draft.id)).toEqual({ reason: 'not-found' })
    expect(value(await a.discardDraft(projectId, id, draft.id))).toBe(true)
    expect(value(await a.drafts(projectId, id))).toEqual([])
    const raw = new DatabaseSync(path)
    raw.prepare('INSERT INTO drafts VALUES(?,?,1,?,NULL,NULL,?,0)').run(uuid(), id, uuid(), '{kaputt')
    raw.close()
    expect(await a.drafts(projectId, id)).toEqual({ reason: 'corrupt' })
  })
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Schemaschritt 2 hebt Stände aus Ticket 49 an', { timeout: 30_000 }, () => {
  let directory: string
  beforeEach(async () => (directory = await mkdtemp(join(tmpdir(), 'minimap-schritt-'))))
  afterEach(() => rm(directory, { force: true, recursive: true }))

  it('macht aus dem bisherigen Text einen Eintrag mit seiner Fassung je Revision', async () => {
    const path = join(directory, 'alt.sqlite')
    const old = new DatabaseSync(path)
    for (const sql of SCHEMA_STEPS[0] ?? []) old.exec(sql)
    old.exec('PRAGMA user_version=1')
    const [project, filled, empty] = [uuid(), uuid(), uuid()]
    old.prepare("INSERT INTO projects VALUES(?,'folder','x','/x',0)").run(project)
    old.prepare('INSERT INTO contexts VALUES(?,?,2,0),(?,?,1,0)').run(filled, project, empty, project)
    old
      .prepare(
        "INSERT INTO revisions VALUES(?,1,1,'user','T','alt',0),(?,2,2,'user','T','neu',5),(?,1,3,'user','L','',0)"
      )
      .run(filled, filled, empty)
    old.close()
    const store = windowOn(path)
    expect(value(await store.read(project, filled)).entries).toEqual([{ id: filled, section: 'notes', text: 'neu' }])
    expect(value(await store.revision(project, filled, 1)).entries).toEqual([
      { id: filled, section: 'notes', text: 'alt' }
    ])
    expect(value(await store.read(project, empty)).entries).toEqual([])
    expect(value(await store.history(project, filled))).toEqual([
      { revision: 1, generation: 1, origin: 'user', created: 0 },
      { revision: 2, generation: 2, origin: 'user', created: 5 }
    ])
    await store.close()
  })
})
