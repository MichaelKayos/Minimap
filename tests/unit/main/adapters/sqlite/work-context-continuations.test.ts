import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { openStore, SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
const here: Known = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' }
/** Der neue Chat: noch ohne jede Freigabe am Stand. */
const fresh: AgentRecipient = { kind: 'agent', session: 'neu', instance: 'claude', agent: 'claude', account: 'konto' }
const user = { kind: 'user' } as const
const uuid = () => crypto.randomUUID()

function storeAt(path: string, mode: 'startup' | 'client' = 'startup'): WorkContextStore {
  const execute = workContextDatabase(path, undefined, mode)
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
async function projectOf(store: WorkContextStore) {
  const reply = valueOf(await store.bind(here))
  if (reply.kind !== 'bound') throw new Error('nicht gebunden')
  return reply.projectId
}
const right = (section: string, role: 'private' | 'read') => ({ section, role, confirm: false, export: true })

/** Ein Stand mit lesbarem Ziel und Entscheidungen, dazu die bestätigte Übergabe als Ableitung des Nutzers. */
async function prepared(store: WorkContextStore, projectId: string) {
  const entries = [
    { id: uuid(), section: 'goal', text: 'Export sicher machen' },
    { id: uuid(), section: 'decisions', text: 'Nur geprüfte Fassungen' }
  ]
  const draft = { operationId: uuid(), title: 'Export', entries, provenance: { origin: 'user' } as const }
  const context = valueOf(await store.create(projectId, draft))
  valueOf(await store.setSectionRight(projectId, context.id, right('goal', 'read')))
  valueOf(await store.setSectionRight(projectId, context.id, right('decisions', 'read')))
  const material = valueOf(await store.derivationMaterial(projectId, context.id, 'read', { recipient: user, at: 2000 }))
  const input = {
    kind: 'summary' as const,
    text: 'Weiter mit dem Export',
    basis: material.basis,
    purpose: 'read' as const
  }
  const doc = valueOf(await store.recordDerivation(projectId, context.id, input, { recipient: user, at: 2001 }))
  const binding = { session: 'neu', source: 'alt', instance: 'claude', account: 'konto', derivationId: doc.id }
  valueOf(await store.bindContinuation(projectId, context.id, binding))
  return { id: context.id, doc, binding }
}
const reservation = (commandId: string, recipient: AgentRecipient = fresh) => ({
  session: 'neu',
  recipient,
  commandId
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Bestätigte Fortsetzung im Bestand (Ticket 70)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-continuations-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('hält Bindung und Text über einen Neustart lesbar, bereit und ohne Übermittlung', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, doc } = await prepared(store, a)
    await store.close()
    const again = storeAt(path)
    const list = valueOf(await again.continuations(await projectOf(again)))
    expect(list).toEqual([
      expect.objectContaining({
        session: 'neu',
        source: 'alt',
        contextId: id,
        derivationId: doc.id,
        digest: doc.digest
      })
    ])
    expect(list[0]?.text).toBe('Weiter mit dem Export')
    expect(list[0]).not.toHaveProperty('outcome')
    await again.close()
  })

  it('übergibt einem neuen Chat ohne Freigabe genau einmal den bestätigten Text', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await prepared(store, a)
    expect(valueOf(await store.reserveContinuation(a, reservation('c1')))).toEqual({
      kind: 'ready',
      text: 'Weiter mit dem Export',
      contextId: id,
      derivationId: expect.any(String)
    })
    // Der ausdrückliche Auftrag bestätigt eine Sessionfreigabe, nur lesend: Der neue Chat liest die
    // Zusammenfassung und bekommt kein Schreibziel (D12); das wählt er erst mit „Mit Kontext senden“.
    const grants = valueOf(await store.access(a, id)).grants
    expect(grants).toEqual([expect.objectContaining({ session: 'neu', scope: 'session', use: 'source' })])
    expect(valueOf(await store.reserveContinuation(a, reservation('c1')))).toEqual({ kind: 'repeat' })
    valueOf(await store.settleContinuation(a, 'neu', 'c1', 'sent'))
    expect(valueOf(await store.reserveContinuation(a, reservation('c2')))).toEqual({ kind: 'none' })
    expect(valueOf(await store.continuations(a))[0]?.outcome).toBe('sent')
    expect(await store.dropContinuation(a, 'neu')).toEqual({ reason: 'invalid' })
    await store.close()
  })

  it('gibt bei abgelehntem Versand Vormerkung und Freigabe frei, die Übergabe bleibt bereit', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await prepared(store, a)
    valueOf(await store.reserveContinuation(a, reservation('c1')))
    valueOf(await store.settleContinuation(a, 'neu', 'c1', 'refused'))
    expect(valueOf(await store.access(a, id)).grants).toEqual([])
    expect(valueOf(await store.continuations(a))[0]).not.toHaveProperty('outcome')
    expect(valueOf(await store.reserveContinuation(a, reservation('c2')))).toMatchObject({ kind: 'ready' })
    await store.close()
  })

  it('sperrt nach zwischenzeitlichem Entzug, bis der Nutzer neu prüft', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, binding } = await prepared(store, a)
    valueOf(await store.setSectionRight(a, id, right('decisions', 'private')))
    expect(await store.reserveContinuation(a, reservation('c1'))).toEqual({ reason: 'denied', cause: 'private' })
    expect(valueOf(await store.continuations(a))[0]?.blocked).toBe('private')
    expect(valueOf(await store.access(a, id)).grants).toEqual([])
    // Neu prüfen: eine neue Ableitung aus dem heutigen Material, an denselben Chat gebunden.
    const material = valueOf(await store.derivationMaterial(a, id, 'read', { recipient: user, at: 3000 }))
    const input = { kind: 'summary' as const, text: 'Nur das Ziel', basis: material.basis, purpose: 'read' as const }
    const doc = valueOf(await store.recordDerivation(a, id, input, { recipient: user, at: 3001 }))
    valueOf(await store.bindContinuation(a, id, { ...binding, derivationId: doc.id }))
    expect(valueOf(await store.continuations(a))[0]).not.toHaveProperty('blocked')
    expect(valueOf(await store.reserveContinuation(a, reservation('c2')))).toMatchObject({
      kind: 'ready',
      text: 'Nur das Ziel'
    })
    await store.close()
  })

  it('bleibt gesperrt, auch wenn das Recht zurückkommt, bis der Nutzer neu bindet', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, binding } = await prepared(store, a)
    valueOf(await store.setSectionRight(a, id, right('decisions', 'private')))
    expect(await store.reserveContinuation(a, reservation('c1'))).toEqual({ reason: 'denied', cause: 'private' })
    valueOf(await store.setSectionRight(a, id, right('decisions', 'read')))
    expect(await store.reserveContinuation(a, reservation('c2'))).toEqual({ reason: 'denied', cause: 'private' })
    expect(valueOf(await store.access(a, id)).grants).toEqual([])
    valueOf(await store.bindContinuation(a, id, binding))
    expect(valueOf(await store.reserveContinuation(a, reservation('c3')))).toMatchObject({ kind: 'ready' })
    await store.close()
  })

  it.each([14, 15])('übernimmt einen Bestand aus Fassung %i ohne Verlust', async (version) => {
    // Den Altbestand mit den damaligen Spalten anlegen. Der heutige Schreiber kennt bereits purpose.
    const opened = openStore(path, SCHEMA_STEPS.slice(0, version))
    if ('reason' in opened) throw new Error(opened.reason)
    const a = uuid()
    const id = uuid()
    const { db } = opened
    try {
      db.prepare("INSERT INTO projects VALUES(?,'git','g-a','/a/.git',1)").run(a)
      db.prepare('INSERT INTO contexts(contextId,projectId,revision,created) VALUES(?,?,1,1)').run(id, a)
      db.prepare(
        "INSERT INTO revisions(contextId,revision,generation,origin,title,created) VALUES(?,1,1,'user','Alt',1)"
      ).run(id)
      db.exec('UPDATE store SET generation=1')
    } finally {
      db.close()
    }
    const store = storeAt(path)
    const context = valueOf(await store.read(a, id))
    expect(context.title).toBe('Alt')
    expect(context.purpose).toBeUndefined()
    expect(valueOf(await store.continuations(a))).toEqual([])
    await store.close()
  })

  it('lehnt nach Widerruf der Sessionfreigabe, Kontowechsel und geändertem Inhalt ab', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, binding } = await prepared(store, a)
    const other = { ...fresh, account: 'anderes' }
    expect(await store.reserveContinuation(a, reservation('c0', other))).toEqual({
      reason: 'denied',
      cause: 'identity-changed'
    })
    expect(valueOf(await store.continuations(a))[0]?.blocked).toBe('identity-changed')
    valueOf(await store.bindContinuation(a, id, binding))
    const grant = valueOf(await store.grant(a, id, { scope: 'session', use: 'target', recipient: fresh }))
    valueOf(await store.revoke(a, id, grant.id))
    expect(await store.reserveContinuation(a, reservation('c1'))).toEqual({ reason: 'denied', cause: 'revoked' })
    expect(valueOf(await store.continuations(a))[0]?.blocked).toBe('revoked')
    await store.close()
  })

  it('verlangt nach geändertem Inhalt der Quelle eine neue Prüfung', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await prepared(store, a)
    const context = valueOf(await store.read(a, id))
    const goal = context.entries.find((entry) => entry.section === 'goal')!
    const change = {
      operationId: uuid(),
      base: context.revision,
      changes: [{ kind: 'edit' as const, id: goal.id, base: context.revision, text: 'Export anders' }],
      provenance: { origin: 'user' as const }
    }
    valueOf(await store.update(a, id, change))
    expect(await store.reserveContinuation(a, reservation('c1'))).toEqual({ reason: 'stale' })
    expect(valueOf(await store.continuations(a))[0]?.blocked).toBe('changed')
    await store.close()
  })

  it('entfernt nur eine unverwendete Bindung und bindet einen fremden Chat nicht um', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, doc } = await prepared(store, a)
    valueOf(await store.dropContinuation(a, 'neu'))
    expect(valueOf(await store.continuations(a))).toEqual([])
    expect(valueOf(await store.reserveContinuation(a, reservation('c1')))).toEqual({ kind: 'none' })
    // Die nur für diese Übergabe gesicherte Zusammenfassung geht mit.
    expect(valueOf(await store.derivations(a, id)).map((item) => item.id)).not.toContain(doc.id)
    const missing = { session: 'neu', source: 'alt', instance: 'claude', account: 'konto', derivationId: doc.id }
    expect(await store.bindContinuation(a, id, missing)).toEqual({ reason: 'not-found' })
    await store.close()
  })

  it('lässt eine anderswo verwendete Zusammenfassung beim Entfernen stehen', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, doc, binding } = await prepared(store, a)
    valueOf(await store.bindContinuation(a, id, { ...binding, session: 'zweiter' }))
    valueOf(await store.dropContinuation(a, 'neu'))
    expect(valueOf(await store.derivations(a, id)).map((item) => item.id)).toContain(doc.id)
    valueOf(await store.dropContinuation(a, 'zweiter'))
    expect(valueOf(await store.derivations(a, id)).map((item) => item.id)).not.toContain(doc.id)
    await store.close()
  })

  it('rechnet eine beim Neustart vorgefundene Vormerkung einmal als ungewiss ab, ohne sie zu wiederholen', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, binding } = await prepared(store, a)
    valueOf(await store.reserveContinuation(a, reservation('c1')))
    // Ein parallel gestarteter Client lässt die Vormerkung der laufenden App in Ruhe.
    const client = storeAt(path, 'client')
    expect(valueOf(await client.continuations(a))[0]?.outcome).toBe('pending')
    await client.close()
    // Absturz zwischen Vormerkung und Abrechnung.
    await store.close()
    const again = storeAt(path)
    expect(valueOf(await again.continuations(a))[0]?.outcome).toBe('unclear')
    expect(valueOf(await again.reserveContinuation(a, reservation('c1')))).toEqual({ kind: 'repeat' })
    // Ein neuer Auftrag geht nicht still ohne Übergabe hinaus, bis der Nutzer entschieden hat.
    expect(await again.reserveContinuation(a, reservation('c2'))).toEqual({ reason: 'stale' })
    await again.close()
    const third = storeAt(path)
    expect(valueOf(await third.continuations(a))[0]?.outcome).toBe('unclear')
    // Danach entscheidet der Nutzer: neu prüfen bindet neu, Entfernen räumt ab.
    valueOf(await third.bindContinuation(a, id, binding))
    expect(valueOf(await third.continuations(a))[0]?.outcome).toBeUndefined()
    expect(valueOf(await third.reserveContinuation(a, reservation('c3')))).toMatchObject({ kind: 'ready' })
    valueOf(await third.settleContinuation(a, 'neu', 'c3', 'unclear'))
    valueOf(await third.dropContinuation(a, 'neu'))
    expect(valueOf(await third.continuations(a))).toEqual([])
    await third.close()
  })

  it('hält eine übermittelte Übergabe als Nachweis fest', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id, binding } = await prepared(store, a)
    valueOf(await store.reserveContinuation(a, reservation('c1')))
    valueOf(await store.settleContinuation(a, 'neu', 'c1', 'sent'))
    expect(await store.dropContinuation(a, 'neu')).toEqual({ reason: 'invalid' })
    expect(await store.bindContinuation(a, id, binding)).toEqual({ reason: 'invalid' })
    await store.close()
  })

  it('macht den Stand nach der Übergabe mit „Mit Kontext senden“ zum Schreibziel des neuen Chats', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await prepared(store, a)
    valueOf(await store.reserveContinuation(a, reservation('c1')))
    valueOf(await store.settleContinuation(a, 'neu', 'c1', 'sent'))
    const [read, structure, access] = [
      valueOf(await store.read(a, id)),
      valueOf(await store.structure(a, id)),
      valueOf(await store.access(a, id))
    ]
    const attached = {
      revision: read.revision,
      digest: baseDigest(baseContext(read.entries, structure, access.sections))
    }
    const link = { session: 'neu', instance: 'claude', account: 'konto', origin: false, attached }
    valueOf(await store.attachSession(a, id, link))
    const reserved = { session: 'neu', recipient: fresh, ...attached, commandId: 'c2' }
    expect(valueOf(await store.reserveContext(a, id, reserved))).toMatchObject({ kind: 'ready' })
    const live = valueOf(await store.access(a, id)).grants.filter((grant) => grant.revoked === undefined)
    expect(live.map((grant) => grant.use)).toEqual(['target'])
    await store.close()
  })
})
