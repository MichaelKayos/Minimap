import { describe, expect, it } from 'vitest'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const goal = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'goal', text: 'Git-Leiste' }
const secret = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a02', section: 'blockers', text: 'Geheim' }

/** Ein Projekt mit einem Stand nach Vorlage „Feature“ und seinem heutigen Grundkontext. */
async function seeded(store: WorkContextStore) {
  const bound = await store.bind(facts)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const projectId = bound.value.projectId
  const made = await store.create(projectId, {
    operationId: crypto.randomUUID(),
    title: 'Git-Leiste',
    entries: [goal, secret],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  const id = made.value.id
  return { projectId, id, attached: await attachable(store, projectId, id) }
}

/** Was die Oberfläche als Nutzer liest und bestätigen lässt. */
async function attachable(store: WorkContextStore, projectId: string, id: string) {
  const [read, structure, access] = await Promise.all([
    store.read(projectId, id),
    store.structure(projectId, id),
    store.access(projectId, id)
  ])
  if (!('value' in read) || !('value' in structure) || !('value' in access)) throw new Error('nicht lesbar')
  return {
    revision: read.value.revision,
    digest: baseDigest(baseContext(read.value.entries, structure.value, access.value.sections))
  }
}

const link = (attached?: { revision: number; digest: string }) => ({
  session: 's1',
  instance: 'codex',
  account: 'konto-a',
  origin: true,
  ...(attached ? { attached } : {})
})
const reservation = (attached: { revision: number; digest: string }, commandId = 'c1') => ({
  session: 's1',
  recipient: agent,
  ...attached,
  commandId
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Sessions und Verwendungen im Bestand (Ticket 58)', { timeout: 30_000 }, () => {
  it('hält höchstens ein Schreibziel je Session; das frühere bleibt als Bezug', async () => {
    const store = memoryWorkContextStore()
    const first = await seeded(store)
    const second = await store.create(first.projectId, {
      operationId: crypto.randomUUID(),
      title: 'Zweiter',
      entries: [],
      provenance: { origin: 'user' }
    })
    if (!('value' in second)) throw new Error('nicht angelegt')
    await store.attachSession(first.projectId, first.id, link(first.attached))
    await store.attachSession(first.projectId, second.value.id, { ...link(), origin: false })
    const reply = await store.sessionLinks(first.projectId)
    if (!('value' in reply)) throw new Error('nicht gelesen')
    const roles = reply.value.links.map((item) => [item.contextId, item.role, !!item.attached])
    expect(roles).toEqual([
      [first.id, 'none', false],
      [second.value.id, 'target', false]
    ])
    expect(reply.value.uses).toEqual([])
  })

  it('übergibt die bestätigte Fassung einmalig und nur mit freigegebenen Abschnitten', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    const ready = await store.reserveContext(projectId, id, reservation(attached))
    expect(ready).toMatchObject({ value: { kind: 'ready', title: 'Git-Leiste', revision: attached.revision } })
    expect(JSON.stringify(ready)).not.toContain('Geheim')
    // „Mit Kontext senden“ ist die Bestätigung: Erst jetzt gibt es eine Sessionfreigabe.
    const access = await store.access(projectId, id)
    expect('value' in access && access.value.grants).toMatchObject([{ scope: 'session', use: 'target', session: 's1' }])
    // Derselbe Auftrag ein zweites Mal übergibt nichts.
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({ value: { kind: 'repeat' } })
    expect(await store.settleContext(projectId, id, 's1', 'c1', 'sent')).toEqual({ value: true })
    const reply = await store.sessionLinks(projectId)
    expect(reply).toMatchObject({
      value: { links: [{ role: 'target' }], uses: [{ revision: attached.revision, outcome: 'sent' }] }
    })
    expect('value' in reply && reply.value.links[0]?.attached).toBeUndefined()
    // Der Anhang ist verbraucht: Ein weiterer Auftrag mit Kontext braucht eine neue Bestätigung.
    expect(await store.reserveContext(projectId, id, reservation(attached, 'c2'))).toEqual({ reason: 'stale' })
  })

  it('verlangt nach geänderter Fassung oder Identität eine neue Bestätigung', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.update(projectId, id, {
      operationId: crypto.randomUUID(),
      base: attached.revision,
      changes: [{ kind: 'edit', id: goal.id, text: 'Neues Ziel' }],
      provenance: { origin: 'user' }
    })
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({ reason: 'stale' })
    const fresh = await attachable(store, projectId, id)
    await store.attachSession(projectId, id, link(fresh))
    const other = { ...reservation(fresh), recipient: { ...agent, account: 'konto-b' } }
    expect(await store.reserveContext(projectId, id, other)).toEqual({ reason: 'denied', cause: 'identity-changed' })
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [] } })
  })

  it('überdeckt einen Widerruf nie mit einer neuen Freigabe', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    const granted = await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    if (!('value' in granted)) throw new Error('nicht erteilt')
    await store.revoke(projectId, id, granted.value.id)
    await store.attachSession(projectId, id, link(attached))
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({
      reason: 'denied',
      cause: 'revoked'
    })
  })

  it('gibt bei Ablehnung des Anbieters Vormerkung und Freigabe frei, der Anhang bleibt', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.reserveContext(projectId, id, reservation(attached))
    expect(await store.settleContext(projectId, id, 's1', 'c1', 'refused')).toEqual({ value: true })
    expect(await store.access(projectId, id)).toMatchObject({ value: { grants: [] } })
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { links: [{ attached }], uses: [] } })
  })

  it('hält ein unklares Ergebnis fest und verbraucht den Anhang ohne Wiederholung', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.reserveContext(projectId, id, reservation(attached))
    await store.settleContext(projectId, id, 's1', 'c1', 'unclear')
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [{ outcome: 'unclear' }] } })
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({ value: { kind: 'repeat' } })
  })

  it('belegt durch Anhängen oder Entfernen keine Verwendung', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.detachSession(projectId, 's1')
    expect(await store.sessionLinks(projectId)).toMatchObject({
      value: { links: [{ role: 'none', origin: true }], uses: [] }
    })
    expect(await store.access(projectId, id)).toMatchObject({ value: { grants: [] } })
  })

  it('sperrt einen pausierten Stand', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.setState(projectId, id, 'pause')
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({
      reason: 'denied',
      cause: 'paused'
    })
  })
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Genau ein Schreibziel je Session, auch in den Freigaben (D12, S-21)', { timeout: 30_000 }, () => {
  /** Ein zweiter Stand im selben Projekt. */
  async function second(store: WorkContextStore, projectId: string) {
    const made = await store.create(projectId, {
      operationId: crypto.randomUUID(),
      title: 'Zweiter',
      entries: [],
      provenance: { origin: 'user' }
    })
    if (!('value' in made)) throw new Error('nicht angelegt')
    return made.value.id
  }
  const writable = async (store: WorkContextStore, projectId: string, id: string) =>
    'value' in (await store.check(projectId, id, { recipient: agent, at: Date.now() + 1 }, 'write', 'goal'))
  const live = async (store: WorkContextStore, projectId: string, id: string) => {
    const access = await store.access(projectId, id)
    if (!('value' in access)) throw new Error('nicht lesbar')
    return access.value.grants.filter((grant) => grant.revoked === undefined && grant.use === 'target')
  }

  it('nimmt beim Wechsel des Schreibziels die Zielfreigabe des bisherigen Stands zurück', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.reserveContext(projectId, id, reservation(attached))
    await store.settleContext(projectId, id, 's1', 'c1', 'sent')
    expect(await live(store, projectId, id)).toHaveLength(1)
    const other = await second(store, projectId)
    await store.attachSession(projectId, other, { ...link(), origin: false })
    expect(await live(store, projectId, id)).toEqual([])
    expect(await writable(store, projectId, id)).toBe(false)
  })

  it('nimmt beim Lösen der Session ihre Zielfreigabe zurück', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.reserveContext(projectId, id, reservation(attached))
    await store.settleContext(projectId, id, 's1', 'c1', 'sent')
    await store.detachSession(projectId, 's1')
    expect(await live(store, projectId, id)).toEqual([])
  })

  it('lässt bei einer neuen Zielfreigabe (auch über MCP) nur sie als Schreibziel der Session stehen', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id } = await seeded(store)
    const other = await second(store, projectId)
    await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    await store.grant(projectId, other, { scope: 'session', use: 'target', recipient: agent })
    expect(await live(store, projectId, id)).toEqual([])
    expect(await live(store, projectId, other)).toHaveLength(1)
    // Eine schreibgeschützte Quelle bleibt daneben bestehen.
    await store.grant(projectId, id, { scope: 'session', use: 'source', recipient: agent })
    expect(await live(store, projectId, other)).toHaveLength(1)
  })

  it('lässt die Session nach Wechsel und Rückkehr oder nach Lösen wieder mit Kontext senden (A → B → A)', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    await store.attachSession(projectId, id, link(attached))
    await store.reserveContext(projectId, id, reservation(attached))
    await store.settleContext(projectId, id, 's1', 'c1', 'sent')
    const other = await second(store, projectId)
    await store.attachSession(projectId, other, { ...link(), origin: false })
    await store.attachSession(projectId, id, link(attached))
    expect(await store.reserveContext(projectId, id, reservation(attached, 'c2'))).toMatchObject({
      value: { kind: 'ready' }
    })
    await store.settleContext(projectId, id, 's1', 'c2', 'sent')
    await store.detachSession(projectId, 's1')
    await store.attachSession(projectId, id, link(attached))
    expect(await store.reserveContext(projectId, id, reservation(attached, 'c3'))).toMatchObject({
      value: { kind: 'ready' }
    })
  })

  it('lässt einen ausdrücklichen Widerruf des Nutzers auch nach Wechsel und Rückkehr stehen (D54)', async () => {
    const store = memoryWorkContextStore()
    const { projectId, id, attached } = await seeded(store)
    const granted = await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    if (!('value' in granted)) throw new Error('nicht erteilt')
    await store.revoke(projectId, id, granted.value.id)
    const other = await second(store, projectId)
    await store.attachSession(projectId, other, { ...link(), origin: false })
    await store.attachSession(projectId, id, link(attached))
    expect(await store.reserveContext(projectId, id, reservation(attached))).toEqual({
      reason: 'denied',
      cause: 'revoked'
    })
  })
})
