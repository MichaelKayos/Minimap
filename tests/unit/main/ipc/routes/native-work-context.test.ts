import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createNativeSessions } from '@src/main/sessions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { contextGate } from '@src/main/work-contexts/sessions'
import { BASE_ATTACHMENT, baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { routeHarness } from '@tests/support/route-harness'
import { page } from './native-harness'

const facts = { kind: 'git', path: '/root', folder: 'f', anchor: 'g', anchorPath: '/root/.git' } as const
const goal = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'goal', text: 'Git-Leiste im Seitenbereich' }

/** Ein Fenster in `/root`, eines in `/other`; der Anbieter bestätigt Anhänge. */
async function setup() {
  const a = page(1),
    other = page(3)
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) => ({
      name: 'A',
      path: absolutePath(id === other.id ? '/other' : '/root')
    })
  }
  const provider = fakeNativeProvider('complete')
  const capabilities = provider.capabilities.bind(provider)
  vi.spyOn(provider, 'capabilities').mockImplementation(async () => {
    const reply = await capabilities()
    if ('reason' in reply) return reply
    return { value: { ...reply.value, features: { ...reply.value.features, attachments: 'confirmed' } } }
  })
  const data = nativeAppData()
  // Nach dem Anbieter kann das Sichern der Session scheitern (`persist` → `storage`).
  const saving = { broken: false }
  const update: typeof data.update = (file, change) => {
    if (saving.broken) return { ok: false, reason: 'io' }
    return data.update(file, change)
  }
  const sessions = createNativeSessions(jsonNativeHistory({ ...data, update }), provider, fakeNativeFolders())
  const store = memoryWorkContextStore()
  const bound = await store.bind(facts)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const projectId = bound.value.projectId
  const made = await store.create(projectId, {
    operationId: crypto.randomUUID(),
    title: 'Git-Leiste',
    entries: [goal],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  const id = made.value.id
  const [structure, access] = await Promise.all([store.structure(projectId, id), store.access(projectId, id)])
  if (!('value' in structure) || !('value' in access)) throw new Error('nicht lesbar')
  const attached = {
    revision: made.value.revision,
    digest: baseDigest(baseContext(made.value.entries, structure.value, access.value.sections))
  }
  const scopes = createConnectionScopes(vi.fn())
  const { call } = routeHarness<Page>((router) =>
    routeNative(
      router,
      sessions,
      registry,
      scopes.scopeOf,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      contextGate(store, async () => ({ projectId }))
    )
  )
  const opened = await call(native.open, 'fake', a)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId, accountId } = opened.value.snapshot
  await store.attachSession(projectId, id, {
    session: sessionId,
    instance: 'fake',
    account: accountId,
    attached,
    origin: true
  })
  const draft = {
    sessionId,
    commandId: 'one',
    options: { model: 'm', effort: null, profile: 'read-only' as const },
    references: [],
    prompt: 'Los',
    workContext: { id, ...attached }
  }
  return { a, other, call, provider, store, projectId, draft, saving }
}

describe('Nativer Auftrag mit Grundkontext (Ticket 58)', () => {
  it('öffnet ohne Auftrag und übergibt den Kontext erst mit dem gesendeten Auftrag', async () => {
    const { a, call, provider, store, projectId, draft } = await setup()
    const start = vi.spyOn(provider, 'start')
    // Öffnen allein (Schnellstart, Fokus, „Teile deine Gedanken“) startet keinen Auftrag.
    expect(start).not.toHaveBeenCalled()
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [] } })
    expect(await call(native.start, draft, a)).toMatchObject({ value: {} })
    expect(start).toHaveBeenCalledOnce()
    const sent = start.mock.calls[0]![0]
    expect(sent.references).toEqual([{ kind: 'attachment', name: BASE_ATTACHMENT }])
    expect(sent.contents?.[0]?.text).toContain('Git-Leiste im Seitenbereich')
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [{ outcome: 'sent' }] } })
  })

  it('schickt nach einem Projektwechsel nichts an die Session im vorigen Projekt (D50)', async () => {
    const { other, call, provider, store, projectId, draft } = await setup()
    const start = vi.spyOn(provider, 'start')
    expect(await call(native.start, draft, other)).toEqual({ reason: 'missing' })
    expect(start).not.toHaveBeenCalled()
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [] } })
  })

  it('lässt nach einer Ablehnung des Anbieters keinen Verwendungsbeleg zurück', async () => {
    const { a, call, provider, store, projectId, draft } = await setup()
    vi.spyOn(provider, 'start').mockResolvedValueOnce({ reason: 'permission-required' })
    expect(await call(native.start, draft, a)).toMatchObject({ reason: 'permission-required' })
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [], links: [{ attached: {} }] } })
  })

  it('rechnet einen angenommenen, aber nicht gesicherten Auftrag als ungewiss ab und hängt nichts erneut an (D22)', async () => {
    const { a, call, provider, store, projectId, draft, saving } = await setup()
    const original = provider.start.bind(provider)
    vi.spyOn(provider, 'start').mockImplementationOnce(async (input) => {
      const reply = await original(input)
      saving.broken = true
      return reply
    })
    expect(await call(native.start, draft, a)).toEqual({ reason: 'storage' })
    const links = await store.sessionLinks(projectId)
    expect(links).toMatchObject({ value: { uses: [{ outcome: 'unclear' }] } })
    if (!('value' in links)) throw new Error('nicht lesbar')
    // Der Anhang ist verbraucht: Der nächste Auftrag trägt ihn nicht noch einmal.
    expect(links.value.links[0]?.attached).toBeUndefined()
  })

  it('rechnet einen Speicherfehler vor dem Anbieter als abgelehnt ab: Der Anhang bleibt, nichts ist belegt', async () => {
    const { a, call, provider, store, projectId, draft, saving } = await setup()
    const start = vi.spyOn(provider, 'start')
    saving.broken = true
    expect(await call(native.start, draft, a)).toEqual({ reason: 'storage' })
    expect(start).not.toHaveBeenCalled()
    const links = await store.sessionLinks(projectId)
    expect(links).toMatchObject({ value: { uses: [] } })
    if (!('value' in links)) throw new Error('nicht lesbar')
    expect(links.value.links[0]?.attached).toBeDefined()
    // Kein Verbrauch: Nach der Reparatur trägt der nächste Auftrag den Anhang genau einmal.
    saving.broken = false
    expect(await call(native.start, { ...draft, commandId: 'two' }, a)).toMatchObject({ value: {} })
    expect(start).toHaveBeenCalledOnce()
    expect(start.mock.calls[0]![0].references).toEqual([{ kind: 'attachment', name: BASE_ATTACHMENT }])
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [{ outcome: 'sent' }] } })
  })

  it('rechnet einen Auftrag, dessen Start wirft, als ungewiss ab statt ihn offen zu lassen', async () => {
    const { a, call, provider, store, projectId, draft } = await setup()
    vi.spyOn(provider, 'start').mockRejectedValueOnce(new Error('Pipe gebrochen'))
    await call(native.start, draft, a).catch(() => undefined)
    const links = await store.sessionLinks(projectId)
    expect(links).toMatchObject({ value: { uses: [{ outcome: 'unclear' }] } })
    if (!('value' in links)) throw new Error('nicht lesbar')
    expect(links.value.links[0]?.attached).toBeUndefined()
  })

  it('meldet eine Sperre des Arbeitsstands vor der Übergabe als neu zu prüfen, nicht als Frage des Profils (P1-5)', async () => {
    const { a, call, provider, store, projectId, draft } = await setup()
    const start = vi.spyOn(provider, 'start')
    vi.spyOn(store, 'check').mockResolvedValue({ reason: 'denied', cause: 'revoked' })
    expect(await call(native.start, draft, a)).toEqual({ reason: 'wrong-request' })
    expect(start).not.toHaveBeenCalled()
    expect(await store.sessionLinks(projectId)).toMatchObject({ value: { uses: [] } })
  })
})
