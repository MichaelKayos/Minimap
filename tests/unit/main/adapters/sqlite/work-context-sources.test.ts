import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { selected, sourceDigest, sourceStatus } from '@src/shared/work-contexts/sources'
import { legacyStore } from './legacy-store'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
const here: Known = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' }
const there: Known = { kind: 'git', path: '/c', folder: 'f-c', anchor: 'g-c', anchorPath: '/c/.git' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' }
const uuid = () => crypto.randomUUID()

function storeAt(path: string): WorkContextStore {
  const execute = workContextDatabase(path)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
async function projectOf(store: WorkContextStore, facts: CheckoutFacts) {
  const reply = valueOf(await store.bind(facts))
  if (reply.kind !== 'bound') throw new Error('nicht gebunden')
  return reply.projectId
}
/** Ein Stand mit lesbaren Anforderungen, Tests und Dateiverweisen und privaten Notizen. */
async function created(store: WorkContextStore, projectId: string, title: string) {
  const entries = [
    { id: uuid(), section: 'requirements', text: `${title}: Anforderung` },
    { id: uuid(), section: 'files', text: 'src/geheim.ts' },
    { id: uuid(), section: 'notes', text: `${title}: privat` }
  ]
  const draft = { operationId: uuid(), title, entries, provenance: { origin: 'user' } as const }
  const context = valueOf(await store.create(projectId, draft))
  for (const section of ['requirements', 'files'])
    valueOf(
      await store.setSectionRight(projectId, context.id, { section, role: 'edit', confirm: false, export: false })
    )
  return context
}
/** Die Auswahl, wie der Nutzer sie in der Vorschau sieht und bestätigt. */
async function selection(
  store: WorkContextStore,
  projectId: string,
  contextId: string,
  sections: string[],
  session = 's1'
) {
  const preview = valueOf(await store.sourcePreview(projectId, session, contextId))
  return {
    revision: preview.revision,
    sections,
    digest: sourceDigest(preview.revision, selected(preview.sections, sections))
  }
}
async function load(store: WorkContextStore, projectId: string, contextId: string, sections = ['requirements']) {
  valueOf(
    await store.prepareSource(projectId, contextId, agent, await selection(store, projectId, contextId, sections))
  )
}
async function edit(store: WorkContextStore, projectId: string, id: string, base: number) {
  const entry = { id: uuid(), section: 'requirements', text: `Neu ${base}` }
  return valueOf(
    await store.update(projectId, id, {
      operationId: uuid(),
      base,
      changes: [{ kind: 'add', entry }],
      provenance: { origin: 'user' }
    })
  )
}
const view = async (store: WorkContextStore, projectId: string, session = 's1') =>
  valueOf(await store.sources(projectId, session))
async function status(store: WorkContextStore, projectId: string, contextId: string) {
  const { sources, uses } = await view(store, projectId)
  const source = sources.find((item) => item.contextId === contextId)
  if (!source) throw new Error('nicht verknüpft')
  return sourceStatus(source, uses)
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Wissensquellen im Bestand (Ticket 63)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-sources-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('hält A als einziges Schreibziel, B dynamisch und C aus fremdem Projekt fest', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const c = await projectOf(store, there)
    const target = await created(store, a, 'A')
    const b = await created(store, a, 'B')
    const foreign = await created(store, c, 'C')
    valueOf(await store.setState(c, foreign.id, 'complete'))
    valueOf(await store.grant(a, target.id, { scope: 'session', use: 'target', recipient: agent }))
    expect(await store.linkSource(a, 's1', target.id)).toEqual({ reason: 'invalid' })
    valueOf(await store.linkSource(a, 's1', b.id))
    valueOf(await store.linkSource(a, 's1', foreign.id))
    // Ein zweites Verknüpfen ändert nichts an der getroffenen Wahl.
    valueOf(await store.linkSource(a, 's1', b.id))
    const { sources, candidates, uses } = await view(store, a)
    expect(sources.map((item) => [item.title, item.mode, item.fixed, item.foreign, item.grant])).toEqual([
      ['B', 'dynamic', undefined, false, 'none'],
      ['C', 'fixed', 1, true, 'none']
    ])
    expect(sources[1]).toMatchObject({ project: '/c', state: 'completed' })
    expect(candidates.map((item) => item.title)).toEqual(['B', 'C'])
    expect(uses).toEqual([])
    await store.close()
  })

  it('lässt die Versionswahl bei Pause, Abschluss und Archiv unverändert', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    valueOf(await store.linkSource(a, 's1', b.id))
    for (const action of ['pause', 'complete', 'archive'] as const) {
      valueOf(await store.setState(a, b.id, action))
      expect((await view(store, a)).sources[0]).toMatchObject({ mode: 'dynamic' })
    }
    valueOf(await store.chooseSource(a, 's1', b.id, { mode: 'fixed', revision: 1 }))
    valueOf(await store.setState(a, b.id, 'restore'))
    expect((await view(store, a)).sources[0]).toMatchObject({ mode: 'fixed', fixed: 1 })
    expect(await store.chooseSource(a, 's1', b.id, { mode: 'fixed', revision: 9 })).toEqual({ reason: 'not-found' })
    await store.close()
  })

  it('belegt nichts durch Verknüpfen, Bestätigen oder eine abgelehnte Übermittlung', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    valueOf(await store.linkSource(a, 's1', b.id))
    expect(await status(store, a, b.id)).toEqual({ kind: 'linked', newer: false })
    await load(store, a, b.id)
    expect(await status(store, a, b.id)).toEqual({ kind: 'prepared', prepared: 1, newer: false })
    expect((await view(store, a)).uses).toEqual([])
    const reserved = valueOf(await store.reserveSources(a, agent, 'c1'))
    expect(reserved.kind).toBe('reserved')
    expect(await status(store, a, b.id)).toEqual({ kind: 'released', newer: false })
    valueOf(await store.settleSources(a, 's1', 'c1', 'refused'))
    expect((await view(store, a)).uses).toEqual([])
    // Klar abgelehnt heißt nie gesendet: Die bestätigte Auswahl gilt wieder für den nächsten Auftrag.
    expect(await status(store, a, b.id)).toEqual({ kind: 'prepared', prepared: 1, newer: false })
    await store.close()
  })

  it('weist nach V3 eine neuere V4 erst nach ihrer tatsächlichen Übermittlung aus', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    await edit(store, a, b.id, 1)
    await edit(store, a, b.id, 2)
    valueOf(await store.linkSource(a, 's1', b.id))
    await load(store, a, b.id)
    valueOf(await store.reserveSources(a, agent, 'c1'))
    valueOf(await store.settleSources(a, 's1', 'c1', 'sent'))
    expect(await status(store, a, b.id)).toEqual({ kind: 'used', used: 3, newer: false })
    await edit(store, a, b.id, 3)
    expect(await status(store, a, b.id)).toEqual({ kind: 'used', used: 3, newer: true })
    await load(store, a, b.id)
    expect(await status(store, a, b.id)).toEqual({ kind: 'prepared', prepared: 4, used: 3, newer: true })
    valueOf(await store.reserveSources(a, agent, 'c2'))
    expect(await status(store, a, b.id)).toMatchObject({ used: 3 })
    valueOf(await store.settleSources(a, 's1', 'c2', 'sent'))
    expect(await status(store, a, b.id)).toEqual({ kind: 'used', used: 4, newer: false })
    expect((await view(store, a)).uses.map((use) => [use.commandId, use.revision, use.outcome])).toEqual([
      ['c1', 3, 'sent'],
      ['c2', 4, 'sent']
    ])
    await store.close()
  })

  it('nennt einen übermittelten Abschnitt, der heute privat ist, als widerrufen (S-37)', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    valueOf(await store.linkSource(a, 's1', b.id))
    await load(store, a, b.id, ['requirements', 'files'])
    valueOf(await store.reserveSources(a, agent, 'c1'))
    valueOf(await store.settleSources(a, 's1', 'c1', 'sent'))
    expect((await view(store, a)).sources[0]).not.toHaveProperty('withdrawn')
    valueOf(await store.setSectionRight(a, b.id, { section: 'files', role: 'private', confirm: false, export: false }))
    expect((await view(store, a)).sources[0]).toMatchObject({ withdrawn: ['files'] })
    await store.close()
  })

  it('sperrt nach Widerruf die alte Auswahl und verlangt für die feste Fassung eine neue Bestätigung', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const c = await projectOf(store, there)
    const foreign = await created(store, c, 'C')
    valueOf(await store.setState(c, foreign.id, 'complete'))
    valueOf(await store.linkSource(a, 's1', foreign.id))
    await load(store, a, foreign.id)
    valueOf(await store.reserveSources(a, agent, 'c1'))
    valueOf(await store.settleSources(a, 's1', 'c1', 'sent'))
    await load(store, a, foreign.id)
    valueOf(await store.revokeSource(a, 's1', foreign.id))
    expect(await status(store, a, foreign.id)).toEqual({ kind: 'revoked', used: 1, newer: false })
    expect(valueOf(await store.reserveSources(a, agent, 'c2'))).toEqual({ kind: 'none' })
    expect(await store.read(c, foreign.id, { recipient: agent, at: 5000 })).toEqual({
      reason: 'denied',
      cause: 'revoked'
    })
    // Erneut anfordern: eine neue Bestätigung mit neuer Freigabe; die frühere Verwendung bleibt belegt.
    await load(store, a, foreign.id)
    expect(await status(store, a, foreign.id)).toEqual({ kind: 'prepared', prepared: 1, used: 1, newer: false })
    const grants = valueOf(await store.access(c, foreign.id)).grants
    expect(grants.map((grant) => grant.revoked === undefined)).toEqual([false, true])
    await store.close()
  })

  it('lehnt beim Versand eine inzwischen widerrufene oder geänderte Auswahl ab und lässt sie verfallen', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    valueOf(await store.linkSource(a, 's1', b.id))
    await load(store, a, b.id)
    const [grant] = valueOf(await store.access(a, b.id)).grants
    valueOf(await store.revoke(a, b.id, grant!.id))
    expect(await store.reserveSources(a, agent, 'c1')).toEqual({ reason: 'denied', cause: 'revoked' })
    expect(await status(store, a, b.id)).toEqual({ kind: 'revoked', newer: false })
    await load(store, a, b.id)
    valueOf(
      await store.setSectionRight(a, b.id, { section: 'requirements', role: 'private', confirm: true, export: false })
    )
    expect(await store.reserveSources(a, agent, 'c2')).toEqual({ reason: 'stale' })
    expect((await view(store, a)).uses).toEqual([])
    // Eine andere Identität in derselben Session braucht eine neue Bestätigung.
    valueOf(
      await store.setSectionRight(a, b.id, { section: 'requirements', role: 'read', confirm: true, export: false })
    )
    await load(store, a, b.id)
    expect(await store.reserveSources(a, { ...agent, account: 'anders' }, 'c3')).toEqual({
      reason: 'denied',
      cause: 'identity-changed'
    })
    await store.close()
  })

  it('übergibt nur gewählte Abschnitte als Text, ohne Schreibrecht, Zustandswechsel oder fremde Quellen', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const c = await projectOf(store, there)
    const b = await created(store, a, 'B')
    const d = await created(store, a, 'D')
    const foreign = await created(store, c, 'C')
    valueOf(await store.setState(c, foreign.id, 'complete'))
    // B nutzt in ihrer eigenen Session D als Quelle; das reicht nicht weiter.
    valueOf(await store.linkSource(a, 's2', d.id))
    valueOf(await store.linkSource(a, 's1', b.id))
    valueOf(await store.linkSource(a, 's1', foreign.id))
    const preview = valueOf(await store.sourcePreview(a, 's1', b.id))
    expect(preview.sections.map((section) => section.section)).toEqual(['requirements', 'files'])
    await load(store, a, b.id, ['files'])
    await load(store, a, foreign.id)
    const reserved = valueOf(await store.reserveSources(a, agent, 'c1'))
    if (reserved.kind !== 'reserved') throw new Error('nichts reserviert')
    expect(reserved.items.map((item) => [item.title, item.sections.map((section) => section.section)])).toEqual([
      ['B', ['files']],
      ['C', ['requirements']]
    ])
    const text = JSON.stringify(reserved.items)
    for (const hidden of ['D:', 'privat', 'B: Anforderung']) expect(text).not.toContain(hidden)
    const change = {
      operationId: uuid(),
      base: 1,
      changes: [{ kind: 'add' as const, entry: { id: uuid(), section: 'requirements', text: 'x' } }],
      provenance: { origin: 'agent' as const }
    }
    expect(await store.update(c, foreign.id, change, { recipient: agent, at: 5000 })).toEqual({
      reason: 'denied',
      cause: 'source-read-only'
    })
    valueOf(await store.settleSources(a, 's1', 'c1', 'sent'))
    expect(valueOf(await store.read(c, foreign.id))).toMatchObject({ state: 'completed', revision: 1 })
    // Derselbe Auftrag noch einmal: nichts Neues wird vorgemerkt.
    expect(valueOf(await store.reserveSources(a, agent, 'c1'))).toEqual({ kind: 'repeat' })
    await store.close()
  })

  it('behält Verwendungen nach dem Entfernen und widerruft dabei die Freigabe', async () => {
    const store = storeAt(path)
    const a = await projectOf(store, here)
    const b = await created(store, a, 'B')
    valueOf(await store.linkSource(a, 's1', b.id))
    await load(store, a, b.id)
    valueOf(await store.reserveSources(a, agent, 'c1'))
    valueOf(await store.settleSources(a, 's1', 'c1', 'unclear'))
    valueOf(await store.unlinkSource(a, 's1', b.id))
    const { sources, uses } = await view(store, a)
    expect(sources).toEqual([])
    expect(uses).toMatchObject([{ contextId: b.id, revision: 1, outcome: 'unclear' }])
    expect(valueOf(await store.access(a, b.id)).grants.every((grant) => grant.revoked !== undefined)).toBe(true)
    await store.close()
  })

  // Mehrere Bestände nacheinander anlegen und öffnen dauert unter Windows in CI länger als 5 s.
  it(
    'hebt einen Bestand der vorigen Fassung an und hält Quellen über einen Neustart',
    { timeout: 30_000 },
    async () => {
      // Der Bestand vor dem Schritt der Wissensquellen, wo immer er nach weiteren Schritten steht.
      const step = SCHEMA_STEPS.findIndex((statements) =>
        statements.some((sql) => sql.includes('CREATE TABLE session_sources'))
      )
      const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, step), here, [])
      const store = storeAt(path)
      expect(await projectOf(store, here)).toBe(projectId)
      valueOf(await store.linkSource(projectId, 's1', id))
      await store.close()
      const check = new DatabaseSync(path, { readOnly: true })
      expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
      check.close()
      const restarted = storeAt(path)
      expect((await view(restarted, projectId)).sources).toMatchObject([{ contextId: id, mode: 'dynamic' }])
      await restarted.close()
    }
  )
})
