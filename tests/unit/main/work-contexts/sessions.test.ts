import { describe, expect, it } from 'vitest'
import { contextGate, recipientOf, withoutContext } from '@src/main/work-contexts/sessions'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { NativeDraft } from '@src/shared/contract/native'
import { BASE_ATTACHMENT, baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const facts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' } as const
const goal = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'goal', text: 'Git-Leiste im Seitenbereich' }
const secret = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a02', section: 'blockers', text: 'Geheimer Blocker' }
const sessionId = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'
const item = {
  entry: { environment: '/a/main' },
  snapshot: { sessionId, providerId: 'codex', accountId: 'konto-a' }
}

async function seeded() {
  const store = memoryWorkContextStore()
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
  const attached = await confirmable(store, projectId, id)
  await store.attachSession(projectId, id, {
    session: sessionId,
    instance: 'codex',
    account: 'konto-a',
    attached,
    origin: true
  })
  const gate = contextGate(store, async () => ({ projectId }))
  return { store, projectId, id, attached, gate }
}

async function confirmable(store: WorkContextStore, projectId: string, id: string) {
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

const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

const draft = (workContext?: NativeDraft['workContext'], commandId = 'c1'): NativeDraft => ({
  sessionId: sessionId as NativeDraft['sessionId'],
  commandId,
  options: { model: 'm', effort: null, profile: 'read-only' },
  prompt: 'Los geht es',
  references: [],
  ...(workContext ? { workContext } : {})
})

describe('Grundkontext beim Versand (Ticket 58)', () => {
  it('lässt einen Auftrag ohne Kontext unverändert', async () => {
    const { gate } = await seeded()
    const prepared = await gate.prepare(item, draft())
    expect('draft' in prepared && prepared.draft).toEqual(draft())
    expect(withoutContext(draft({ id: goal.id, revision: 1, digest: '0123456789abcdef' }))).toEqual({
      reason: 'unsupported'
    })
  })

  it('hängt die bestätigte Fassung einmalig an und belegt sie erst nach der Annahme', async () => {
    const { store, projectId, id, attached, gate } = await seeded()
    const prepared = await gate.prepare(item, draft({ id, ...attached }))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.workContext).toBeUndefined()
    expect(prepared.draft.references).toEqual([{ kind: 'attachment', name: BASE_ATTACHMENT }])
    const text = prepared.draft.attachments?.[0]?.text ?? ''
    expect(text).toContain('Git-Leiste im Seitenbereich')
    expect(text).not.toContain('Geheimer Blocker')
    expect(await prepared.allowed()).toBe(true)
    // Vor der Antwort gibt es keinen Verwendungsnachweis.
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [{ outcome: 'pending' }] } })
    await prepared.settle({ value: true })
    expect(await store.sessionLinks(projectId)).toMatchObject({
      value: { uses: [{ outcome: 'sent', revision: attached.revision }] }
    })
    // Derselbe Auftrag noch einmal trägt den Kontext nicht erneut.
    const again = await gate.prepare(item, draft({ id, ...attached }))
    expect('draft' in again && again.draft.attachments).toBeUndefined()
  })

  it('wiederholt nach unklarem Ergebnis nichts und verlangt für den nächsten Auftrag neue Bestätigung', async () => {
    const { store, projectId, id, attached, gate } = await seeded()
    const prepared = await gate.prepare(item, draft({ id, ...attached }))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'unclear' })
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [{ outcome: 'unclear' }] } })
    expect(await gate.prepare(item, draft({ id, ...attached }, 'c2'))).toEqual({ reason: 'wrong-request' })
  })

  it('lehnt nach Widerruf vor der Übergabe ab', async () => {
    const { store, projectId, id, attached, gate } = await seeded()
    const prepared = await gate.prepare(item, draft({ id, ...attached }))
    if ('reason' in prepared) throw new Error(prepared.reason)
    const access = await store.access(projectId, id)
    const grant = 'value' in access ? access.value.grants[0] : undefined
    if (!grant) throw new Error('keine Freigabe')
    await store.revoke(projectId, id, grant.id)
    expect(await prepared.allowed()).toBe(false)
    await prepared.settle({ reason: 'permission-required' })
    // Ein neuer Versuch überdeckt den Widerruf nicht. Die Sperre gehört zum Arbeitsstand, nicht zum
    // Rechteprofil des Chats: `wrong-request` wie bei 70, sonst fiele das Profil auf „nur lesen“ (P1-5).
    expect(await gate.prepare(item, draft({ id, ...attached }, 'c2'))).toEqual({ reason: 'wrong-request' })
  })

  it('verlangt bei anderer Identität neue Bestätigung', async () => {
    const { id, attached, gate } = await seeded()
    const other = { ...item, snapshot: { ...item.snapshot, accountId: 'konto-b' } }
    expect(await gate.prepare(other, draft({ id, ...attached }))).toEqual({ reason: 'wrong-request' })
  })

  it('sperrt den Versand, wenn ein Abschnitt nach dem Vorbereiten privat wird, statt ihn still wegzulassen (S-12)', async () => {
    const { store, projectId, id, attached, gate } = await seeded()
    const prepared = await gate.prepare(item, draft({ id, ...attached }))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(await prepared.allowed()).toBe(true)
    valueOf(
      await store.setSectionRight(projectId, id, { section: 'goal', role: 'private', confirm: false, export: false })
    )
    expect(await prepared.allowed()).toBe(false)
  })

  it('bestimmt den Empfänger aus der Bindung', () => {
    expect(recipientOf(item.snapshot)).toEqual({
      kind: 'agent',
      session: sessionId,
      instance: 'codex',
      agent: 'codex',
      account: 'konto-a'
    })
  })
})
