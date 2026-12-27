import { describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { workContextClient } from '@src/main/ports/work-context-store'
import { factKey, type FactInput } from '@src/shared/work-contexts/events'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const link = { session: 's1', instance: 'codex', account: 'konto-a', origin: true }

async function made(store: WorkContextStore, projectId: string, title: string) {
  const reply = await store.create(projectId, {
    operationId: crypto.randomUUID(),
    title,
    entries: [],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in reply)) throw new Error('nicht angelegt')
  return reply.value.id
}

/** Ein Projekt mit den Ständen A und B; die Session s1 schreibt in A. */
async function seeded(store = memoryWorkContextStore()) {
  const bound = await store.bind(facts)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const projectId = bound.value.projectId
  const a = await made(store, projectId, 'A')
  const b = await made(store, projectId, 'B')
  await store.attachSession(projectId, a, link)
  return { store, projectId, a, b }
}

const test = (runId: string, action = 'a1', outcome: FactInput['outcome'] = 'failed'): FactInput => ({
  key: factKey('s1', runId, 'test', action),
  kind: 'test',
  outcome,
  subject: 'npm test',
  source: 'observed',
  session: 's1',
  runId,
  at: 5,
  text: 'Tests · fehlgeschlagen · npm test'
})

async function entries(store: WorkContextStore, projectId: string, id: string) {
  const read = await store.read(projectId, id)
  if (!('value' in read)) throw new Error('nicht lesbar')
  return read.value.entries.filter((entry) => entry.section === 'tests')
}
async function listed(store: WorkContextStore, projectId: string, id: string) {
  const reply = await store.facts(projectId, id)
  if (!('value' in reply)) throw new Error('nicht lesbar')
  return reply.value
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Technische Ereignisse im Bestand (Ticket 62)', { timeout: 30_000 }, () => {
  it('schreibt einen Testlauf in den aktiven Stand, mit Herkunft system', async () => {
    const { store, projectId, a } = await seeded()
    const reply = await store.recordFact(projectId, test('r1'))
    expect(reply).toMatchObject({ value: { kind: 'recorded', contextId: a, state: 'applied' } })
    expect((await entries(store, projectId, a)).map((entry) => entry.text)).toEqual([
      'Tests · fehlgeschlagen · npm test'
    ])
    const history = await store.history(projectId, a)
    expect('value' in history && history.value.at(-1)).toMatchObject({ origin: 'system', sourceSession: 's1' })
  })

  it('lässt doppelte und verspätete Meldungen nach dem Wechsel von A nach B höchstens einmal auf A wirken', async () => {
    const { store, projectId, a, b } = await seeded()
    expect(await store.noteRun(projectId, 's1', 'r1')).toEqual({ value: true })
    await store.attachSession(projectId, b, { ...link, origin: false })
    // Verspätet: Der Lauf r1 begann, als A das Schreibziel war.
    expect(await store.recordFact(projectId, test('r1'))).toMatchObject({ value: { contextId: a } })
    expect(await store.recordFact(projectId, test('r1'))).toEqual({ value: { kind: 'repeat' } })
    expect(await entries(store, projectId, a)).toHaveLength(1)
    expect(await entries(store, projectId, b)).toHaveLength(0)
    // Ein neuer Lauf gehört zu B.
    expect(await store.recordFact(projectId, test('r2'))).toMatchObject({ value: { contextId: b } })
  })

  it('lässt einen Lauf ohne Schreibziel ungeordnet, auch nach späterem Anhängen', async () => {
    const { store, projectId, b } = await seeded()
    await store.detachSession(projectId, 's1')
    await store.noteRun(projectId, 's1', 'r1')
    await store.attachSession(projectId, b, { ...link, origin: false })
    expect(await store.recordFact(projectId, test('r1'))).toEqual({ value: { kind: 'unassigned' } })
    expect((await listed(store, projectId, b)).facts).toEqual([])
  })

  it('merkt bei Pause nur vor; Übernehmen schreibt bei der Rückkehr, Verwerfen nicht', async () => {
    for (const decision of ['take', 'skip'] as const) {
      const { store, projectId, a } = await seeded()
      await store.setState(projectId, a, 'pause')
      expect(await store.recordFact(projectId, test('r1'))).toMatchObject({ value: { state: 'held' } })
      expect(await entries(store, projectId, a)).toHaveLength(0)
      const resumed = await store.settleHeld(projectId, a, decision)
      expect(resumed).toMatchObject({ value: { state: 'active' } })
      expect(await entries(store, projectId, a)).toHaveLength(decision === 'take' ? 1 : 0)
      expect((await listed(store, projectId, a)).facts[0]?.state).toBe(decision === 'take' ? 'applied' : 'discarded')
      // Ein zweites Mal findet nichts Vorgemerktes mehr und schreibt nichts nach.
      expect(await store.settleHeld(projectId, a, 'take')).toMatchObject({ value: { state: 'active' } })
      expect(await entries(store, projectId, a)).toHaveLength(decision === 'take' ? 1 : 0)
      await store.setState(projectId, a, 'archive')
      expect(await store.settleHeld(projectId, a, 'take')).toEqual({ reason: 'invalid' })
    }
  })

  it('verwirft bei einem abgeschlossenen Stand, ohne ihn wieder aufzunehmen', async () => {
    const { store, projectId, a } = await seeded()
    await store.setState(projectId, a, 'complete')
    expect(await store.recordFact(projectId, test('r1'))).toMatchObject({ value: { state: 'held' } })
    expect(await store.settleHeld(projectId, a, 'skip')).toMatchObject({ value: { state: 'completed' } })
    expect((await listed(store, projectId, a)).facts[0]?.state).toBe('discarded')
  })

  it('schreibt eine gleiche Zeile aus einem neuen Lauf nicht noch einmal', async () => {
    const { store, projectId, a } = await seeded()
    await store.recordFact(projectId, test('r1'))
    expect(await store.recordFact(projectId, test('r2'))).toMatchObject({ value: { state: 'recorded' } })
    expect(await entries(store, projectId, a)).toHaveLength(1)
  })

  it('achtet auf die Rechte des Abschnitts: ohne Bearbeiten bleibt der Fakt ein Fakt', async () => {
    const { store, projectId, a } = await seeded()
    await store.setSectionRight(projectId, a, { section: 'tests', role: 'suggest', confirm: true, export: false })
    expect(await store.recordFact(projectId, test('r1'))).toMatchObject({ value: { state: 'recorded' } })
    expect(await entries(store, projectId, a)).toHaveLength(0)
  })

  it('ordnet eine manuelle Prüfung dem genannten Stand zu, mit Arbeitskopie', async () => {
    const { store, projectId, b } = await seeded()
    const commit: FactInput = {
      key: factKey(b, 'commit', 'abc'),
      kind: 'commit',
      subject: 'abc',
      source: 'git',
      at: 3,
      text: 'Commit · abc'
    }
    const checkoutId = crypto.randomUUID()
    expect(await store.recordFact(projectId, commit, { contextId: b, checkoutId })).toMatchObject({
      value: { contextId: b, state: 'recorded' }
    })
    expect((await listed(store, projectId, b)).facts[0]).toMatchObject({ kind: 'commit', checkout: checkoutId })
  })

  it('beantwortet den Abschlussvorschlag; nur Abschließen ändert den Zustand', async () => {
    const { store, projectId, a } = await seeded()
    const merge: FactInput = {
      key: factKey('s1', 'r1', 'merge', 'a9'),
      kind: 'merge',
      subject: 'gh pr merge 12',
      source: 'observed',
      session: 's1',
      runId: 'r1',
      at: 4,
      text: 'Merge · gh pr merge 12'
    }
    await store.recordFact(projectId, merge)
    expect(await store.answerClosing(projectId, a, merge.key, 'later')).toMatchObject({ value: { state: 'active' } })
    expect((await listed(store, projectId, a)).decisions).toEqual([
      { cause: merge.key, decision: 'later', at: expect.any(Number) }
    ])
    expect(await store.answerClosing(projectId, a, merge.key, 'complete')).toMatchObject({
      value: { state: 'completed' }
    })
    expect(await store.answerClosing(projectId, a, 'unbekannt', 'later')).toEqual({ reason: 'not-found' })
  })

  // Eine alte Datei anlegen und anheben dauert unter Windows in CI länger als 5 s (8 s gemessen).
  it('hebt eine Datei der Fassung vor Ticket 62 an, ohne Inhalte zu verlieren', { timeout: 30_000 }, async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wc-62-'))
    const path = join(dir, 'work-contexts.sqlite')
    try {
      const old = new DatabaseSync(path)
      for (const sql of SCHEMA_STEPS.slice(0, -1).flat()) old.exec(sql)
      old.exec(`PRAGMA user_version=${SCHEMA_STEPS.length - 1}`)
      old.close()
      const execute = workContextDatabase(path)
      const store = workContextClient(async (request) => execute(structuredClone(request)))
      const { projectId, a } = await seeded(store)
      expect(await store.recordFact(projectId, test('r1'))).toMatchObject({ value: { contextId: a } })
      await store.close()
      const check = new DatabaseSync(path)
      expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
      check.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
