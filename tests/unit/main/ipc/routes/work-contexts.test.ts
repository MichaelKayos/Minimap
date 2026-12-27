import { describe, expect, it } from 'vitest'
import { workContexts } from '@src/shared/contract/work-contexts'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage, wid } from '@tests/fakes/connection'
import type { ConnectionId } from '@src/shared/brands'
import { routeWorkContexts, type SessionBindings } from '@src/main/ipc/routes/work-contexts'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { routeHarness } from '@tests/support/route-harness'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Zwei Ordner ohne Repository, je ein eigenes Projekt. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => (path.startsWith('/fehlt') ? undefined : path),
  directoryId: async (path) => 'id:' + path
}
const windows = new Map<ConnectionId, string>([
  [wid(1), '/projekt/a'],
  [wid(2), '/projekt/b'],
  [wid(3), '/fehlt']
])
const page = (id: number): Page => fakePage(id)

const entry = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'notes', text: 'eins' }
const edit = (id: string, base: number, text: string) => ({
  id,
  operationId: crypto.randomUUID(),
  base,
  changes: [{ kind: 'edit' as const, id: entry.id, text }]
})

/** Eine native Session im Ordner `/projekt/a` mit ihrer Bindung; sonst keine. */
const sessions: SessionBindings = {
  find: (root, id) =>
    root === '/projekt/a' && id === 'sitzung-1'
      ? { value: { snapshot: { sessionId: 'sitzung-1', providerId: 'codex', accountId: 'konto-a' } } }
      : { reason: 'missing' }
}

/** Seiten, die Ereignisse sammeln: was jedes Fenster erfährt. */
function harness() {
  const contexts = createWorkContexts(memoryWorkContextStore(), files)
  const sent: { page: number; channel: string; value: unknown }[] = []
  const environmentPages = () =>
    [1, 2].map((id) => ({
      page: {
        ...fakePage(id),
        send: (channel: string, value: unknown) => sent.push({ page: id, channel, value })
      }
    }))
  const route = routeHarness<Page>((router) =>
    routeWorkContexts(
      router,
      contexts,
      {
        environmentOf: (sender: Pick<Page, 'id'>) => {
          const path = windows.get(sender.id)
          return path ? { name: 'x', path } : undefined
        },
        environmentPages
      } as unknown as Parameters<typeof routeWorkContexts>[2],
      sessions
    )
  )
  return Object.assign(route, { sent })
}

describe('Route der Arbeitsstände (M15, Ticket 49)', () => {
  it('liest und schreibt nur im Projekt des Fensters', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [entry] },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    expect(await route.call(workContexts.read, { id }, page(1))).toEqual(made)
    expect(await route.call(workContexts.read, { id }, page(2))).toEqual({ reason: 'not-found' })
    expect(await route.call(workContexts.update, edit(id, 1, 'fremd'), page(2))).toEqual({ reason: 'not-found' })
    expect(await route.call(workContexts.update, edit(id, 1, 'zwei'), page(1))).toMatchObject({
      value: { revision: 2, entries: [{ text: 'zwei' }] }
    })
    // Ein Fenster schreibt als Nutzer, ohne Quellsession; erst danach erfahren alle Fenster die Revision.
    expect(await route.call(workContexts.history, { id }, page(1))).toEqual({
      value: [1, 2].map((revision) => ({
        revision,
        generation: expect.any(Number),
        origin: 'user',
        operationId: expect.any(String),
        created: expect.any(Number)
      }))
    })
    expect(route.sent.filter(({ value }) => (value as { revision: number }).revision === 2)).toEqual(
      [1, 2].map((target) => ({ page: target, channel: 'work-contexts.changed', value: { id, revision: 2 } }))
    )
    expect(await route.call(workContexts.revision, { id, revision: 1 }, page(1))).toMatchObject({
      value: { entries: [entry] }
    })
    const draft = { id: crypto.randomUUID(), base: 2, operationId: crypto.randomUUID(), changes: [] }
    expect(await route.call(workContexts.saveDraft, { id, draft }, page(1))).toMatchObject({ value: draft })
    expect(await route.call(workContexts.drafts, { id }, page(2))).toEqual({ reason: 'not-found' })
    expect(await route.call(workContexts.drafts, { id }, page(1))).toMatchObject({ value: [draft] })
    expect(await route.call(workContexts.discardDraft, { id, draftId: draft.id }, page(1))).toEqual({ value: true })
    expect(await route.call(workContexts.list, undefined, page(1))).toMatchObject({ value: [{ id, revision: 2 }] })
    expect(await route.call(workContexts.list, undefined, page(2))).toEqual({ value: [] })
  })
  it('reicht die Entscheidung über einen Konflikt und ihr Zurücknehmen unverändert durch (Ticket 55)', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [entry] },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    await route.call(workContexts.update, edit(id, 1, 'zwei'), page(1))
    const both = await route.call(workContexts.update, edit(id, 1, 'drei'), page(1))
    if (!('value' in both)) throw new Error('kein Konflikt')
    const conflict = both.value.conflicts[0]!.id
    expect(
      await route.call(workContexts.update, { ...edit(id, 3, 'drei'), resolve: [conflict] }, page(1))
    ).toMatchObject({
      value: { revision: 4, entries: [{ text: 'drei' }], conflicts: [] }
    })
    // Ablehnen und zurücknehmen: Der Konflikt ist wieder offen.
    const again = await route.call(workContexts.update, edit(id, 4, 'fünf'), page(1))
    const other = await route.call(workContexts.update, edit(id, 4, 'sechs'), page(1))
    if (!('value' in again) || !('value' in other)) throw new Error('nicht geschrieben')
    const open = other.value.conflicts[0]!.id
    const keep = { id, operationId: crypto.randomUUID(), base: 6, changes: [], resolve: [open] }
    expect(await route.call(workContexts.update, keep, page(1))).toMatchObject({ value: { conflicts: [] } })
    const undo = { id, operationId: crypto.randomUUID(), base: 7, changes: [], reopen: [open] }
    expect(await route.call(workContexts.update, undo, page(1))).toMatchObject({
      value: { revision: 8, conflicts: [{ id: open }] }
    })
    // Erst nach der Entscheidung erfahren alle Fenster die neue Revision.
    expect(route.sent.filter(({ value }) => (value as { revision: number }).revision === 4)).toHaveLength(2)
  })

  it('meldet Fenster ohne Ordner, fehlende Ordner und ungültige Titel mit Grund', async () => {
    const route = harness()
    expect(await route.call(workContexts.list, undefined, page(9))).toEqual({ reason: 'no-environment' })
    expect(await route.call(workContexts.list, undefined, page(3))).toEqual({ reason: 'unavailable' })
    const blank = { operationId: crypto.randomUUID(), title: ' ', entries: [] }
    expect(await route.call(workContexts.create, blank, page(1))).toEqual({ reason: 'invalid' })
  })

  it('gibt Freigaben nur an bestätigte Sessions, widerruft sie und meldet geänderte Rechte (Ticket 51)', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [entry] },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    const right = { section: 'notes', role: 'read' as const, confirm: true, export: false }
    expect(await route.call(workContexts.setSectionRight, { id, right }, page(1))).toEqual({
      value: { sections: [right], grants: [] }
    })
    expect(await route.call(workContexts.setSectionRight, { id, right }, page(2))).toEqual({ reason: 'not-found' })
    // Ein externes Terminal oder eine unbekannte Session erhält keine Freigabe.
    for (const session of ['terminal-7', 'sitzung-1'])
      expect(
        await route.call(
          workContexts.grant,
          { id, session, scope: 'session', use: 'target' },
          page(session === 'terminal-7' ? 1 : 2)
        )
      ).toEqual({ reason: 'denied', cause: 'unclear-identity' })
    // Ein Dauerrecht erlaubt nur Lesen: als Schreibziel lehnt die Route es ab.
    expect(
      await route.call(workContexts.grant, { id, session: 'sitzung-1', scope: 'durable', use: 'target' }, page(1))
    ).toEqual({ reason: 'invalid' })
    // Ohne gebundene Session in diesem Fenster gibt es keinen bestätigten Agenten und kein Dauerrecht.
    expect(
      await route.call(workContexts.grant, { id, session: 'sitzung-1', scope: 'durable', use: 'source' }, page(2))
    ).toEqual({ reason: 'denied', cause: 'unclear-identity' })
    const granted = await route.call(
      workContexts.grant,
      { id, session: 'sitzung-1', scope: 'session', use: 'target' },
      page(1)
    )
    expect(granted).toMatchObject({
      value: {
        scope: 'session',
        use: 'target',
        session: 'sitzung-1',
        instance: 'codex',
        agent: 'codex',
        account: 'konto-a'
      }
    })
    if (!('value' in granted)) throw new Error('nicht freigegeben')
    const revoked = await route.call(workContexts.revoke, { id, grantId: granted.value.id }, page(1))
    expect(revoked).toMatchObject({ value: { id: granted.value.id, revoked: expect.any(Number) } })
    expect(await route.call(workContexts.access, { id }, page(1))).toMatchObject({
      value: { sections: [right], grants: [{ id: granted.value.id, revoked: expect.any(Number) }] }
    })
    expect(route.sent.filter(({ channel }) => channel === 'work-contexts.access-changed')).toHaveLength(6)
    // Der Nutzer im Fenster liest weiter alles, auch nach dem Widerruf.
    expect(await route.call(workContexts.read, { id }, page(1))).toEqual(made)
  })
  it('erteilt ein Dauerrecht zum Lesen für Agent und Konto der gebundenen Session und widerruft es (51.2, 54.4)', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [entry] },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    const durable = await route.call(
      workContexts.grant,
      { id, session: 'sitzung-1', scope: 'durable', use: 'source' },
      page(1)
    )
    expect(durable).toMatchObject({ value: { scope: 'durable', use: 'source', agent: 'codex', account: 'konto-a' } })
    if (!('value' in durable)) throw new Error('nicht freigegeben')
    // Ohne Bindung an eine Session: über Sessions hinweg gilt es für denselben Agenten und dasselbe Konto.
    expect(durable.value.session).toBeUndefined()
    const revoked = await route.call(workContexts.revoke, { id, grantId: durable.value.id }, page(1))
    expect(revoked).toMatchObject({ value: { id: durable.value.id, revoked: expect.any(Number) } })
  })

  it('vergleicht, benennt Meilensteine und stellt als Nutzer wieder her (Ticket 56)', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [entry] },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    await route.call(workContexts.update, edit(id, 1, 'zwei'), page(1))
    expect(await route.call(workContexts.mark, { id, revision: 1, name: 'Anfang' }, page(1))).toEqual({
      value: [{ revision: 1, name: 'Anfang', created: expect.any(Number) }]
    })
    expect(route.sent.filter(({ channel }) => channel === 'work-contexts.milestones-changed')).toHaveLength(2)
    expect(await route.call(workContexts.milestones, { id }, page(2))).toEqual({ reason: 'not-found' })
    expect(await route.call(workContexts.compare, { id, from: 1, to: 2 }, page(1))).toMatchObject({
      value: { from: { entries: [{ text: 'eins' }] }, to: { entries: [{ text: 'zwei' }] } }
    })
    const restored = { id, operationId: crypto.randomUUID(), base: 2, from: 1, selection: { sections: ['notes'] } }
    expect(await route.call(workContexts.restore, restored, page(1))).toMatchObject({
      value: { revision: 3, entries: [{ text: 'eins' }] }
    })
    expect(await route.call(workContexts.history, { id }, page(1))).toMatchObject({
      value: [{ revision: 1 }, { revision: 2 }, { revision: 3, origin: 'user' }]
    })
    expect(route.sent.filter(({ value }) => (value as { revision?: number }).revision === 3)).toHaveLength(2)
  })
})

describe('Struktur über die Route (M15, Ticket 54)', () => {
  it('legt mit Vorlage an, ändert die Struktur nur im eigenen Projekt und meldet sie allen Fenstern', async () => {
    const route = harness()
    const made = await route.call(
      workContexts.create,
      { operationId: crypto.randomUUID(), title: 'Stand', entries: [], template: 'release' },
      page(1)
    )
    if (!('value' in made)) throw new Error('nicht angelegt')
    const { id } = made.value
    const first = (reply: { value: { section: string; name?: string }[] } | object) =>
      'value' in reply ? reply.value.slice(0, 2).map(({ section, name }) => name ?? section) : reply
    expect(first(await route.call(workContexts.structure, { id }, page(1)))).toEqual(['goal', 'tests'])
    expect(await route.call(workContexts.structure, { id }, page(2))).toEqual({ reason: 'not-found' })
    const change = { section: 'tests', name: 'Prüfungen', hidden: false, base: false }
    expect(await route.call(workContexts.setSection, { id, change }, page(2))).toEqual({ reason: 'not-found' })
    expect(first(await route.call(workContexts.setSection, { id, change }, page(1)))).toEqual(['goal', 'Prüfungen'])
    expect(first(await route.call(workContexts.moveSection, { id, section: 'tests', position: 0 }, page(1)))).toEqual([
      'Prüfungen',
      'goal'
    ])
    const added = await route.call(workContexts.addSection, { id, name: 'Notizen' }, page(1))
    expect(added).toMatchObject({ value: expect.arrayContaining([expect.objectContaining({ name: 'Notizen' })]) })
    const channels = route.sent.filter(({ page: target }) => target === 2).map(({ channel }) => channel)
    expect(channels.filter((channel) => channel === 'work-contexts.structure-changed')).toHaveLength(3)
    expect(channels).toContain('work-contexts.access-changed')
  })
})
