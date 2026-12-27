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
import { selected, sourceDigest } from '@src/shared/work-contexts/sources'
import { legacyStore } from './legacy-store'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
const here: Known = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' }
const user = { kind: 'user' } as const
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
async function projectOf(store: WorkContextStore) {
  const reply = valueOf(await store.bind(here))
  if (reply.kind !== 'bound') throw new Error('nicht gebunden')
  return reply.projectId
}
/** Ein Stand mit lesbaren Anforderungen und Tests, privaten Notizen und, als Schreibziel, einer Freigabe für den Agenten. */
async function created(store: WorkContextStore, projectId: string, target = true) {
  const entries = [
    { id: uuid(), section: 'requirements', text: 'Export sicher machen' },
    { id: uuid(), section: 'tests', text: 'Rechteentzug geprüft' },
    { id: uuid(), section: 'notes', text: 'Kundendaten' }
  ]
  const draft = { operationId: uuid(), title: 'Export', entries, provenance: { origin: 'user' } as const }
  const context = valueOf(await store.create(projectId, draft))
  valueOf(await store.setSectionRight(projectId, context.id, rightOf('requirements', 'read', true)))
  valueOf(await store.setSectionRight(projectId, context.id, rightOf('tests', 'read', false)))
  if (target) valueOf(await store.grant(projectId, context.id, { scope: 'session', use: 'target', recipient: agent }))
  return context
}
const rightOf = (section: string, role: 'private' | 'read', exported: boolean) => ({
  section,
  role,
  confirm: false,
  export: exported
})
const scope = (recipient: AgentRecipient | typeof user, at = 5000) => ({ recipient, at })

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Ableitungen im Bestand (Ticket 64)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-derivations-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('filtert das Material vor der Ableitung für Empfänger und Zweck', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const forAgent = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    expect(forAgent.sections.map((item) => item.section)).toEqual(['requirements', 'tests'])
    expect(JSON.stringify(forAgent)).not.toContain('Kundendaten')
    const forExport = valueOf(await store.derivationMaterial(a, id, 'export', scope(user)))
    expect(forExport.basis.sections).toEqual(['requirements'])
    const stranger = { ...agent, session: 's2', instance: 'x' }
    expect(await store.derivationMaterial(a, id, 'read', scope(stranger))).toMatchObject({ reason: 'denied' })
    await store.close()
  })

  it('sichert eine Zusammenfassung mit Herkunft und lehnt eine veraltete Grundlage ab', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const forged = { ...material.basis, sections: ['requirements', 'notes'] }
    const summary = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const }
    expect(await store.recordDerivation(a, id, { ...summary, basis: forged }, scope(agent))).toEqual({
      reason: 'stale'
    })
    const saved = valueOf(await store.recordDerivation(a, id, { ...summary, basis: material.basis }, scope(agent)))
    expect(saved.origin).toMatchObject({
      sources: [{ contextId: id, revision: 1, sections: ['requirements', 'tests'] }],
      creator: { kind: 'agent', agent: 'claude', account: 'konto', session: 's1' },
      recipient: agent,
      purpose: 'read',
      at: 5000
    })
    expect(saved.status).toEqual({ state: 'current', stale: false })
    // Ein Agent ersetzt keine Ableitung; nur der Nutzer erstellt neu.
    expect(
      await store.recordDerivation(a, id, { ...summary, basis: material.basis, replace: saved.id }, scope(agent))
    ).toEqual({ reason: 'invalid' })
    await store.close()
  })

  it('kennzeichnet nach geänderter Quelle veraltet und sperrt nach Rechteentzug vor der Verwendung', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const context = await created(store, a)
    const { id } = context
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const saved = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    const entry = { id: uuid(), section: 'tests', text: 'Neuer Test' }
    const change = { operationId: uuid(), base: 1, changes: [{ kind: 'add' as const, entry }] }
    valueOf(await store.update(a, id, { ...change, provenance: { origin: 'user' } }))
    expect(valueOf(await store.derivations(a, id))[0]?.status).toEqual({ state: 'stale', stale: true })
    expect(valueOf(await store.useDerivation(a, id, saved.id, 'read', scope(agent)))).toEqual({
      kind: 'usable',
      text: 'Kurz',
      stale: true
    })
    valueOf(await store.setSectionRight(a, id, rightOf('tests', 'private', false)))
    expect(valueOf(await store.derivations(a, id))[0]?.status).toMatchObject({ state: 'locked', cause: 'private' })
    expect(valueOf(await store.useDerivation(a, id, saved.id, 'read', scope(agent)))).toEqual({
      kind: 'locked',
      cause: 'private'
    })
    // Gesperrtes erreicht den Agenten auch über die Liste nicht.
    expect(valueOf(await store.derivations(a, id, scope(agent)))).toEqual([])
    await store.close()
  })

  it('erstellt einen gesperrten Überblick sicher neu, nur aus heute zulässigen Quellen', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'overview' as const, text: 'Alt', purpose: 'read' as const, basis: material.basis }
    const old = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    expect(old.origin?.creator).toEqual({ kind: 'minimap' })
    valueOf(await store.setSectionRight(a, id, rightOf('tests', 'private', false)))
    const now = valueOf(await store.derivationMaterial(a, id, 'read', scope(user)))
    expect(now.basis.sections).toEqual(['requirements'])
    const fresh = { kind: 'overview' as const, text: 'Neu', purpose: 'read' as const, basis: now.basis }
    valueOf(await store.recordDerivation(a, id, { ...fresh, replace: old.id }, scope(user)))
    const list = valueOf(await store.derivations(a, id))
    expect(list.map((item) => [item.text, item.status.state])).toEqual([['Neu', 'current']])
    await store.close()
  })

  it('gibt einen redigierten Text nur ausdrücklich und nur in dieser Fassung frei, ohne Quellrechte zu ändern', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const summary = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    const redacted = valueOf(await store.redact(a, id, summary.id, 'Geprüft'))
    expect(redacted).toMatchObject({ kind: 'redacted', parent: summary.id, origin: summary.origin })
    expect(redacted.release).toBeUndefined()
    valueOf(await store.setSectionRight(a, id, rightOf('tests', 'private', false)))
    const before = valueOf(await store.access(a, id))
    expect(valueOf(await store.useDerivation(a, id, redacted.id, 'read', scope(agent)))).toMatchObject({
      kind: 'locked'
    })
    expect(await store.releaseDerivation(a, id, redacted.id, summary.digest)).toEqual({ reason: 'stale' })
    expect(await store.releaseDerivation(a, id, summary.id, summary.digest)).toEqual({ reason: 'invalid' })
    const released = valueOf(await store.releaseDerivation(a, id, redacted.id, redacted.digest))
    // Ein Rechtewechsel allein lässt nichts veralten.
    expect(released.status).toEqual({ state: 'released', stale: false })
    expect(valueOf(await store.access(a, id))).toEqual(before)
    expect(valueOf(await store.useDerivation(a, id, redacted.id, 'read', scope(agent)))).toMatchObject({
      kind: 'usable',
      text: 'Geprüft'
    })
    expect(valueOf(await store.useDerivation(a, id, summary.id, 'read', scope(agent)))).toMatchObject({
      kind: 'locked'
    })
    await store.close()
  })

  it('hält eine unlesbare Herkunft als unklar und gibt sie nicht automatisch weiter', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const saved = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    await store.close()
    const db = new DatabaseSync(path)
    db.prepare("UPDATE derivations SET origin='{kaputt' WHERE derivationId=?").run(saved.id)
    db.close()
    const restarted = storeAt(path)
    expect(valueOf(await restarted.derivations(a, id))[0]?.status.state).toBe('unclear')
    expect(valueOf(await restarted.useDerivation(a, id, saved.id, 'read', scope(agent)))).toEqual({ kind: 'unclear' })
    expect(valueOf(await restarted.useDerivation(a, id, saved.id, 'read', scope(user)))).toMatchObject({
      kind: 'usable'
    })
    valueOf(await restarted.discardDerivation(a, id, saved.id))
    expect(valueOf(await restarted.derivations(a, id))).toEqual([])
    await restarted.close()
  })

  it('sperrt einen freigegebenen Text mit unklarer Herkunft, bis der Nutzer sie bestätigt (S-38)', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const summary = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    const redacted = valueOf(await store.redact(a, id, summary.id, 'Geprüft'))
    valueOf(await store.releaseDerivation(a, id, redacted.id, redacted.digest))
    await store.close()
    const db = new DatabaseSync(path)
    db.prepare("UPDATE derivations SET origin='{kaputt' WHERE derivationId=?").run(redacted.id)
    db.close()
    const restarted = storeAt(path)
    const locked = valueOf(await restarted.derivations(a, id)).find((item) => item.id === redacted.id)
    expect(locked?.status).toEqual({ state: 'unconfirmed', stale: false })
    expect(valueOf(await restarted.useDerivation(a, id, redacted.id, 'read', scope(agent)))).toEqual({
      kind: 'unclear'
    })
    const confirmed = valueOf(await restarted.releaseDerivation(a, id, redacted.id, redacted.digest, true))
    expect(confirmed.status).toEqual({ state: 'released', stale: false })
    expect(valueOf(await restarted.useDerivation(a, id, redacted.id, 'read', scope(agent)))).toMatchObject({
      kind: 'usable',
      text: 'Geprüft'
    })
    await restarted.close()
  })

  // Mehrere Bestände nacheinander anlegen und öffnen dauert unter Windows in CI länger als 5 s.
  it('hebt einen Bestand der vorigen Fassung an', { timeout: 30_000 }, async () => {
    const step = SCHEMA_STEPS.findIndex((statements) =>
      statements.some((sql) => sql.includes('CREATE TABLE derivations'))
    )
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, step), here, [])
    const store = storeAt(path)
    expect(await projectOf(store)).toBe(projectId)
    expect(valueOf(await store.derivations(projectId, id))).toEqual([])
    await store.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
  })

  it('lässt Agenten nur mit Sessionfreigabe als Schreibziel und nicht in pausierten Ständen sichern', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const { id } = await created(store, a)
    const material = valueOf(await store.derivationMaterial(a, id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const reader = { ...agent, session: 's2' }
    valueOf(await store.grant(a, id, { scope: 'durable', use: 'source', recipient: reader }))
    expect(await store.recordDerivation(a, id, input, scope(reader))).toEqual({
      reason: 'denied',
      cause: 'durable-read-only'
    })
    valueOf(await store.setState(a, id, 'pause'))
    expect(await store.recordDerivation(a, id, input, scope(agent))).toEqual({ reason: 'denied', cause: 'paused' })
    valueOf(await store.setState(a, id, 'resume'))
    const summary = valueOf(await store.recordDerivation(a, id, input, scope(agent)))
    valueOf(await store.setState(a, id, 'complete'))
    expect(await store.redact(a, id, summary.id, 'Geprüft')).toEqual({ reason: 'denied', cause: 'closed' })
    expect(await store.discardDerivation(a, id, summary.id)).toEqual({ reason: 'denied', cause: 'closed' })
    await store.close()
  })

  it('nimmt verwendete Wissensquellen der Session in die Herkunft auf und sperrt nach deren Widerruf', async () => {
    const store = storeAt(path)
    const a = await projectOf(store)
    const target = await created(store, a)
    const source = await created(store, a, false)
    valueOf(await store.linkSource(a, 's1', source.id))
    const preview = valueOf(await store.sourcePreview(a, 's1', source.id))
    const keys = ['requirements']
    const digest = sourceDigest(preview.revision, selected(preview.sections, keys))
    valueOf(await store.prepareSource(a, source.id, agent, { revision: preview.revision, sections: keys, digest }))
    valueOf(await store.reserveSources(a, agent, 'c1'))
    valueOf(await store.settleSources(a, 's1', 'c1', 'sent'))
    const material = valueOf(await store.derivationMaterial(a, target.id, 'read', scope(agent)))
    const input = { kind: 'summary' as const, text: 'Kurz', purpose: 'read' as const, basis: material.basis }
    const summary = valueOf(await store.recordDerivation(a, target.id, input, scope(agent)))
    expect(summary.origin?.sources.map((item) => [item.contextId, item.sections])).toEqual([
      [target.id, ['requirements', 'tests']],
      [source.id, ['requirements']]
    ])
    expect(summary.status.state).toBe('current')
    valueOf(await store.revokeSource(a, 's1', source.id))
    expect(valueOf(await store.useDerivation(a, target.id, summary.id, 'read', scope(agent)))).toEqual({
      kind: 'locked',
      cause: 'revoked'
    })
    await store.close()
  })
})
