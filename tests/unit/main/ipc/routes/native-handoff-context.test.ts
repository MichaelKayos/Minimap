import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { workContexts } from '@src/shared/contract/work-contexts'
import { routeNative } from '@src/main/ipc/routes/native'
import { routeWorkContexts } from '@src/main/ipc/routes/work-contexts'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createNativeSessions } from '@src/main/sessions'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { BASE_ATTACHMENT, baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { routeHarness } from '@tests/support/route-harness'
import { page } from './native-harness'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const goal = 'Git-Leiste im Seitenbereich'

/** Der Anbieter bestätigt Anhänge; so prüft der Versand den Grundkontext wie bei Codex und Claude Code. */
function withAttachments(provider: NativeAgentProvider) {
  const capabilities = provider.capabilities.bind(provider)
  vi.spyOn(provider, 'capabilities').mockImplementation(async () => {
    const reply = await capabilities()
    if ('reason' in reply) return reply
    return { value: { ...reply.value, features: { ...reply.value.features, attachments: 'confirmed' } } }
  })
  return provider
}

/** Ein Start der App: dieselben App-Daten und derselbe Bestand, neue Sitzungen, neue Anbieter. */
function boot(data: ReturnType<typeof nativeAppData>, contexts: ReturnType<typeof createWorkContexts>) {
  const a = page(1)
  const environment = { name: 'A', path: absolutePath('/root') }
  const registry = {
    environmentOf: () => environment,
    environmentPages: () => [{ environment, page: a as unknown as Page }]
  }
  const codex = withAttachments(fakeNativeProvider('complete'))
  const claude = withAttachments(fakeNativeProvider('complete', 'claude'))
  const sessions = createNativeSessions(
    jsonNativeHistory(data),
    codex,
    fakeNativeFolders(),
    undefined,
    undefined,
    undefined,
    [claude]
  )
  const scopes = createConnectionScopes(vi.fn())
  const { call } = routeHarness<Page>((router) => {
    routeNative(
      router,
      sessions,
      registry,
      scopes.scopeOf,
      ...[undefined, undefined, undefined, undefined, undefined, undefined, undefined],
      {
        prepare: (item, draft) => contexts.gate.prepare(item, draft)
      }
    )
    routeWorkContexts(router, contexts, registry, sessions)
  })
  return { a, call, codex, claude }
}

type Booted = ReturnType<typeof boot>

/** Die heutige Fassung des Grundkontexts, wie die Vorschau sie zeigt. */
async function version({ call, a }: Booted, id: string) {
  const [read, structure, access] = await Promise.all([
    call(workContexts.read, { id }, a),
    call(workContexts.structure, { id }, a),
    call(workContexts.access, { id }, a)
  ])
  if (!('value' in read) || !('value' in structure) || !('value' in access)) throw Error('nicht lesbar')
  const base = baseContext(read.value.entries, structure.value, access.value.sections)
  return { revision: read.value.revision, digest: baseDigest(base) }
}

const options = { model: 'm', effort: null, profile: 'read-only' as const }
const attachedRefs = (provider: NativeAgentProvider) =>
  vi
    .mocked(provider.start)
    .mock.calls.filter(([input]) => input.references.some((ref) => 'name' in ref && ref.name === BASE_ATTACHMENT))

/** Eine Codex-Session, die den Stand schon verwendet hat, und ein gespeicherter Übergabeentwurf. */
async function before(data: ReturnType<typeof nativeAppData>, contexts: ReturnType<typeof createWorkContexts>) {
  const first = boot(data, contexts)
  const { call, a } = first
  const made = await call(
    workContexts.create,
    { operationId: crypto.randomUUID(), title: 'Git-Leiste', entries: [], template: 'feature' },
    a
  )
  if (!('value' in made)) throw Error('nicht angelegt')
  const id = made.value.id
  const filled = await call(
    workContexts.update,
    {
      id,
      operationId: crypto.randomUUID(),
      base: made.value.revision,
      changes: [{ kind: 'add', entry: { id: crypto.randomUUID(), section: 'goal', text: goal } }]
    },
    a
  )
  if (!('value' in filled)) throw Error('nicht geändert')
  const opened = await call(native.open, 'fake', a)
  if ('reason' in opened) throw Error(opened.reason)
  const source = opened.value.snapshot.sessionId
  // Wie die Ansicht: Wer den Chat zeigt, bedient ihn.
  await call(native.snapshot, source, a)
  const attached = await version(first, id)
  await call(workContexts.attachSession, { contextId: id, session: source, attached, origin: true }, a)
  vi.spyOn(first.codex, 'start')
  const sent = await call(
    native.start,
    { sessionId: source, commandId: 'q', options, references: [], prompt: 'Los', workContext: { id, ...attached } },
    a
  )
  if ('reason' in sent) throw Error(sent.reason)
  expect(attachedRefs(first.codex)).toHaveLength(1)
  const draft = {
    id: crypto.randomUUID(),
    sessionId: source,
    sequence: sent.value.snapshot.sequence,
    name: 'Übergabe',
    text: 'Weiter mit der Git-Leiste',
    files: [],
    folder: { key: 'root', path: '/root' },
    kind: 'native' as const,
    providerId: 'claude',
    workContext: { id, ...attached }
  }
  expect(await call(native.saveTransfer, draft, a)).toEqual({ value: true })
  return { id, source, draft }
}

describe('Übergabe an einen anderen Agenten mit Arbeitsstand (Ticket 59)', () => {
  it('wechselt nach Neustart von Codex zu Claude Code; nur die geprüfte Fassung geht genau einmal hinaus', async () => {
    const data = nativeAppData()
    const contexts = createWorkContexts(memoryWorkContextStore(), files)
    const { id, source, draft } = await before(data, contexts)

    // Neustart: Der Entwurf samt geprüftem Stand ist wieder da.
    const next = boot(data, contexts)
    const { call, a, claude } = next
    await call(native.snapshot, source, a)
    expect(await call(native.transferInfo, source, a)).toMatchObject({
      value: { pending: { request: { workContext: draft.workContext } } }
    })
    vi.spyOn(claude, 'start')
    const sessionsBefore = await call(workContexts.sessions, undefined, a)

    const moved = await call(native.transfer, { ...draft, accountId: 'local', confirmed: true }, a)
    if ('reason' in moved) throw Error(moved.reason)
    const target = moved.value.sessionId
    // Der Wechsel selbst sendet nichts: Der neue Chat hat nur einen Entwurf.
    expect(claude.start).not.toHaveBeenCalled()
    expect(
      await call(
        workContexts.attachSession,
        { contextId: id, session: target, attached: draft.workContext, origin: true },
        a
      )
    ).toEqual({ value: true })

    const after = await call(workContexts.sessions, undefined, a)
    if (!('value' in after) || !('value' in sessionsBefore)) throw Error('nicht lesbar')
    // Empfänger aus der Bindung des Ziels: Claude Code mit eigenem Konto, Quelle unverändert.
    expect(after.value.links.find((link) => link.session === target)).toMatchObject({
      instance: 'claude',
      account: 'local',
      role: 'target',
      attached: { revision: draft.workContext.revision, digest: draft.workContext.digest }
    })
    expect(after.value.links.filter((link) => link.session === source)).toEqual(
      sessionsBefore.value.links.filter((link) => link.session === source)
    )
    expect(after.value.uses).toEqual(sessionsBefore.value.uses)
    // Keine Freigabe der Quelle geht mit; erst „Mit Kontext senden“ im neuen Chat erteilt eine.
    const rights = await call(workContexts.access, { id }, a)
    expect(rights).toMatchObject({ value: {} })
    if (!('value' in rights)) throw Error('nicht lesbar')
    expect(rights.value.grants.filter((grant) => grant.session === target)).toEqual([])

    const first = { sessionId: target, commandId: 'c1', options, references: [], prompt: 'Weiter' }
    expect(await call(native.start, { ...first, workContext: draft.workContext }, a)).toMatchObject({ value: {} })
    expect(attachedRefs(claude)).toHaveLength(1)
    expect(vi.mocked(claude.start).mock.calls[0]![0].contents?.[0]?.text).toContain(goal)
    // Derselbe Auftrag oder ein weiterer mit dem verbrauchten Anhang liefert ihn nicht erneut.
    await call(native.start, { ...first, workContext: draft.workContext }, a).catch(() => undefined)
    expect(await call(native.start, { ...first, commandId: 'c2', workContext: draft.workContext }, a)).toMatchObject({
      reason: 'wrong-request'
    })
    expect(attachedRefs(claude)).toHaveLength(1)
    expect(await call(workContexts.sessions, undefined, a)).toMatchObject({
      value: { uses: expect.arrayContaining([expect.objectContaining({ session: target, outcome: 'sent' })]) }
    })
  })

  it('übergibt keine geänderte Fassung: der Anhang verlangt neue Prüfung, gesendet wird nichts', async () => {
    const data = nativeAppData()
    const contexts = createWorkContexts(memoryWorkContextStore(), files)
    const { id, source, draft } = await before(data, contexts)
    const next = boot(data, contexts)
    const { call, a, claude } = next
    await call(native.snapshot, source, a)
    const moved = await call(native.transfer, { ...draft, accountId: 'local', confirmed: true }, a)
    if ('reason' in moved) throw Error(moved.reason)
    await call(
      workContexts.attachSession,
      { contextId: id, session: moved.value.sessionId, attached: draft.workContext, origin: true },
      a
    )
    const read = await call(workContexts.read, { id }, a)
    if (!('value' in read)) throw Error('nicht lesbar')
    await call(
      workContexts.update,
      {
        id,
        operationId: crypto.randomUUID(),
        base: read.value.revision,
        changes: [{ kind: 'add', entry: { id: crypto.randomUUID(), section: 'goal', text: 'Neu' } }]
      },
      a
    )
    vi.spyOn(claude, 'start')
    const input = { sessionId: moved.value.sessionId, commandId: 'c1', options, references: [], prompt: 'Weiter' }
    expect(await call(native.start, { ...input, workContext: draft.workContext }, a)).toMatchObject({
      reason: 'wrong-request'
    })
    expect(claude.start).not.toHaveBeenCalled()
  })
})
